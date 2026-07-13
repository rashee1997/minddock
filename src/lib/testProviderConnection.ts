export async function testProviderConnection(
  testUrl: string,
  apiKey: string
): Promise<boolean> {
  try {
    const response = await fetch(testUrl, {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    return response.ok;
  } catch {
    return false;
  }
}
