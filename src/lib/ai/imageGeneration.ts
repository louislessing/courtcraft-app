const ENDPOINT = '/api/ai/image-generation-direct';

export async function generateImage(
  prompt: string,
  options: {
    size?: '1024x1024' | '1792x1024' | '1024x1792';
    quality?: 'standard' | 'hd';
    style?: 'vivid' | 'natural';
  } = {}
) {
  const response = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      prompt,
      size: options.size ?? '1024x1024',
      quality: options.quality ?? 'standard',
      style: options.style ?? 'vivid',
    }),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data?.error || `Image generation failed (${response.status})`);
  }

  return data as { data: Array<{ b64_json: string; revised_prompt?: string }> };
}
