use keyring::Entry;
use tauri::command;

const SERVICE: &str = "minddock";

#[command]
pub fn save_api_key(provider: String, api_key: String) -> Result<(), String> {
    let entry = Entry::new(SERVICE, &provider).map_err(|e| e.to_string())?;
    entry.set_password(&api_key).map_err(|e| e.to_string())
}

#[command]
pub fn get_api_key(provider: String) -> Result<Option<String>, String> {
    let entry = Entry::new(SERVICE, &provider).map_err(|e| e.to_string())?;
    match entry.get_password() {
        Ok(pw) => Ok(Some(pw)),
        Err(keyring::Error::NoEntry) => Ok(None),
        Err(e) => Err(e.to_string()),
    }
}

#[command]
pub fn delete_api_key(provider: String) -> Result<(), String> {
    let entry = Entry::new(SERVICE, &provider).map_err(|e| e.to_string())?;
    match entry.delete_credential() {
        Ok(_) | Err(keyring::Error::NoEntry) => Ok(()),
        Err(e) => Err(e.to_string()),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::Once;

    static INIT: Once = Once::new();

    // keyring's own `keyring::mock` module is *not* used here. Its
    // documented persistence model is `CredentialPersistence::EntryOnly`:
    // `MockCredentialBuilder::build()` unconditionally returns a fresh,
    // empty `MockCredential` on every call, regardless of the (service,
    // user) pair passed in. That means two independent `Entry::new(SERVICE,
    // provider)` calls with identical arguments do NOT see each other's
    // data under `keyring::mock` — which is exactly the pattern
    // save_api_key/get_api_key/delete_api_key use (each is a fresh Tauri
    // command invocation that constructs its own Entry). Real OS-native
    // backends (Secret Service, Keychain, Credential Manager) persist
    // externally keyed by (service, user), so this pattern works correctly
    // in production; `keyring::mock` alone can't validate that round trip.
    // `process_mock` below reproduces `CredentialPersistence::ProcessOnly`
    // instead — an in-memory HashMap keyed by (service, user) and shared
    // across every `Entry::new()` call in the process — which is the
    // minimum fidelity needed to actually exercise save -> get -> delete
    // as three separate calls the way the real command handlers do.
    mod process_mock {
        use keyring::credential::{CredentialApi, CredentialBuilderApi, CredentialPersistence};
        use keyring::{Credential, CredentialBuilder, Error, Result};
        use std::any::Any;
        use std::collections::HashMap;
        use std::sync::Mutex;

        type CredentialKey = (String, String);
        type CredentialMap = HashMap<CredentialKey, Vec<u8>>;

        static STORE: Mutex<Option<CredentialMap>> = Mutex::new(None);

        fn with_store<T>(f: impl FnOnce(&mut CredentialMap) -> T) -> T {
            let mut guard = STORE.lock().expect("process mock store poisoned");
            let map = guard.get_or_insert_with(HashMap::new);
            f(map)
        }

        #[derive(Debug)]
        struct ProcessCredential {
            key: (String, String),
        }

        impl CredentialApi for ProcessCredential {
            fn set_secret(&self, secret: &[u8]) -> Result<()> {
                with_store(|s| {
                    s.insert(self.key.clone(), secret.to_vec());
                });
                Ok(())
            }

            fn get_secret(&self) -> Result<Vec<u8>> {
                with_store(|s| s.get(&self.key).cloned()).ok_or(Error::NoEntry)
            }

            fn delete_credential(&self) -> Result<()> {
                let existed = with_store(|s| s.remove(&self.key).is_some());
                if existed {
                    Ok(())
                } else {
                    Err(Error::NoEntry)
                }
            }

            fn as_any(&self) -> &dyn Any {
                self
            }
        }

        struct ProcessCredentialBuilder;

        impl CredentialBuilderApi for ProcessCredentialBuilder {
            fn build(&self, _target: Option<&str>, service: &str, user: &str) -> Result<Box<Credential>> {
                Ok(Box::new(ProcessCredential {
                    key: (service.to_string(), user.to_string()),
                }))
            }

            fn as_any(&self) -> &dyn Any {
                self
            }

            fn persistence(&self) -> CredentialPersistence {
                CredentialPersistence::ProcessOnly
            }
        }

        pub fn install() -> Box<CredentialBuilder> {
            Box::new(ProcessCredentialBuilder)
        }
    }

    fn setup() {
        // set_default_credential_builder panics if called more than once per
        // process; cargo test runs all #[test] fns in the same process, so
        // this must be idempotent across the whole module, not per-test.
        INIT.call_once(|| {
            keyring::set_default_credential_builder(process_mock::install());
        });
    }

    #[test]
    fn save_then_get_returns_the_same_value() {
        setup();
        save_api_key("openai".into(), "sk-test-123".into()).unwrap();
        let result = get_api_key("openai".into()).unwrap();
        assert_eq!(result, Some("sk-test-123".into()));
    }

    #[test]
    fn get_before_save_returns_none_not_an_error() {
        setup();
        let result = get_api_key("never-saved-provider".into());
        assert_eq!(result, Ok(None));
    }

    #[test]
    fn save_overwrites_an_existing_value_for_the_same_provider() {
        setup();
        save_api_key("overwrite-provider".into(), "first-value".into()).unwrap();
        save_api_key("overwrite-provider".into(), "second-value".into()).unwrap();
        let result = get_api_key("overwrite-provider".into()).unwrap();
        assert_eq!(result, Some("second-value".into()));
    }

    #[test]
    fn delete_removes_the_value_so_a_subsequent_get_returns_none() {
        setup();
        save_api_key("delete-me-provider".into(), "sk-temp".into()).unwrap();
        delete_api_key("delete-me-provider".into()).unwrap();
        let result = get_api_key("delete-me-provider".into()).unwrap();
        assert_eq!(result, None);
    }

    #[test]
    fn delete_on_a_never_set_provider_does_not_error() {
        setup();
        let result = delete_api_key("never-touched-provider".into());
        assert_eq!(result, Ok(()));
    }

    #[test]
    fn keys_for_different_providers_do_not_collide() {
        setup();
        save_api_key("openai-collision".into(), "openai-secret".into()).unwrap();
        save_api_key("anthropic-collision".into(), "anthropic-secret".into()).unwrap();

        assert_eq!(
            get_api_key("openai-collision".into()).unwrap(),
            Some("openai-secret".into())
        );
        assert_eq!(
            get_api_key("anthropic-collision".into()).unwrap(),
            Some("anthropic-secret".into())
        );
    }

    #[test]
    fn service_name_is_fixed_and_not_derived_from_user_input() {
        setup();
        // A provider string crafted to look like a service name must not be
        // able to redirect which OS-level keychain namespace an entry lands
        // in — SERVICE is a fixed constant, never built from `provider`.
        let hostile_provider = "not-minddock";
        save_api_key(hostile_provider.into(), "sk-hostile".into()).unwrap();

        let direct_entry = Entry::new(SERVICE, hostile_provider).unwrap();
        assert_eq!(direct_entry.get_password().unwrap(), "sk-hostile");

        let wrong_service_entry = Entry::new(hostile_provider, hostile_provider).unwrap();
        assert!(
            matches!(wrong_service_entry.get_password(), Err(keyring::Error::NoEntry)),
            "entry must not be reachable under a service name derived from the provider"
        );
    }
}
