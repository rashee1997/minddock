export async function testProviderConnection(
  provider: string,
  apiKey: string
): Promise<boolean> {
  try {
    const response = await fetch(`https://api.${provider}.com/v1/models`, {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    return response.ok;
  } catch {
    return false;
  }
}
