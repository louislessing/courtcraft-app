'use client';

import { useState, useCallback } from 'react';
import { generateImage } from '@/lib/ai/imageGeneration';

interface ImageResult {
  data: Array<{ b64_json: string; revised_prompt?: string }>;
}

interface GenerateOptions {
  size?: '1024x1024' | '1792x1024' | '1024x1792';
  quality?: 'standard' | 'hd';
  style?: 'vivid' | 'natural';
}

export function useImageGeneration() {
  const [image, setImage] = useState<ImageResult | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const generate = useCallback(async (prompt: string, options: GenerateOptions = {}) => {
    setImage(null);
    setError(null);
    setIsLoading(true);

    try {
      const result = await generateImage(prompt, options);
      setImage(result);
      return result;
    } catch (err: any) {
      const msg = err?.message || 'Image generation failed. Please try again.';
      setError(msg);
      return null;
    } finally {
      setIsLoading(false);
    }
  }, []);

  return { image, isLoading, error, generate };
}
