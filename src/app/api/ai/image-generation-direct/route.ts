import { getClientIp, RATE_LIMITS, rateLimit } from '@/lib/rateLimit';
import { NextRequest, NextResponse } from 'next/server';

export async function POST(request: NextRequest) {
  // Rate limiting
  const ip = getClientIp(request);
  const rl = rateLimit(`ai:image-direct:${ip}`, RATE_LIMITS.ai);
  if (!rl.success) {
    return NextResponse.json(
      { error: 'Too many requests. Please wait before generating another image.' },
      {
        status: 429,
        headers: { 'Retry-After': String(Math.ceil((rl.resetAt - Date.now()) / 1000)) },
      }
    );
  }

  try {
    const body = await request.json();
    const { prompt, size = '1024x1024', quality = 'standard', style = 'vivid', n = 1 } = body;

    if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
      return NextResponse.json(
        { error: 'Missing required field: prompt' },
        { status: 400 }
      );
    }

    const apiKey = process.env.NEXT_PUBLIC_OPENAI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: 'OpenAI API key is not configured on the server.' },
        { status: 500 }
      );
    }

    // dall-e-3 valid sizes: 1024x1024, 1792x1024, 1024x1792
    // dall-e-3 valid quality: standard, hd
    // dall-e-3 valid style: vivid, natural
    const validSizes = ['1024x1024', '1792x1024', '1024x1792'];
    const resolvedSize = validSizes.includes(size) ? size : '1024x1024';
    const resolvedQuality = quality === 'hd' ? 'hd' : 'standard';
    const resolvedStyle = style === 'natural' ? 'natural' : 'vivid';

    const openaiRes = await fetch('https://api.openai.com/v1/images/generations', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: 'dall-e-3',
        prompt: prompt.trim(),
        n: 1, // dall-e-3 only supports n=1
        size: resolvedSize,
        quality: resolvedQuality,
        style: resolvedStyle,
        response_format: 'b64_json',
      }),
    });

    const data = await openaiRes.json();

    if (!openaiRes.ok) {
      const message = data?.error?.message || openaiRes.statusText || 'Unknown OpenAI error';
      console.error('[image-generation] OpenAI error:', openaiRes.status, message);
      return NextResponse.json(
        { error: message },
        { status: openaiRes.status }
      );
    }

    // Return in the shape the hook expects: { data: [{ b64_json, revised_prompt }] }
    return NextResponse.json(data);
  } catch (error: any) {
    console.error('[image-generation] Unexpected error:', error?.message || error);
    return NextResponse.json(
      { error: error?.message || 'Unexpected server error' },
      { status: 500 }
    );
  }
}
