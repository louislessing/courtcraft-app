'use client';

import { useState, useCallback, useRef } from 'react';
import { getChatCompletion, getStreamingChatCompletion } from '@/lib/ai/chatCompletion';

export interface ChatRetryInfo {
  attempt: number;
  maxRetries: number;
}

export function useChat(provider: string, model: string, streaming: boolean = true) {
  const [response, setResponse] = useState('');
  const [fullResponse, setFullResponse] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [retryInfo, setRetryInfo] = useState<ChatRetryInfo | null>(null);

  // Track in-flight requests so callers can stop generation cleanly.
  const stopRequestedRef = useRef(false);

  const sendMessage = useCallback(
    async (messages: object[], parameters: object = {}) => {
      stopRequestedRef.current = false;
      setResponse('');
      setFullResponse(streaming ? [] : null);
      setIsLoading(true);
      setError(null);
      setRetryInfo(null);

      try {
        if (streaming) {
          await getStreamingChatCompletion(
            provider,
            model,
            messages,
            (chunk) => {
              if (stopRequestedRef.current) return;
              setFullResponse((prev: any[]) => [...prev, chunk]);
              const content = chunk?.choices?.[0]?.delta?.content;
              if (content) setResponse((prev) => prev + content);
            },
            () => {
              if (stopRequestedRef.current) return;
              setIsLoading(false);
            },
            (err) => {
              if (stopRequestedRef.current) return;
              setError(err);
              setIsLoading(false);
            },
            parameters
          );
        } else {
          const result = await getChatCompletion(provider, model, messages, parameters);
          if (stopRequestedRef.current) return;
          setFullResponse(result);
          setResponse(result?.choices?.[0]?.message?.content || '');
          setIsLoading(false);
        }
      } catch (err) {
        if (stopRequestedRef.current) return;
        setError(err instanceof Error ? err : new Error('Unknown error'));
        setIsLoading(false);
      }
    },
    [provider, model, streaming]
  );

  // Signals the in-flight stream to stop updating state. The underlying SDK call
  // will still run to completion in the background, but no further chunks will be
  // applied to React state — matching the user's "Stop" button intent.
  const stopGeneration = useCallback(() => {
    stopRequestedRef.current = true;
    setIsLoading(false);
  }, []);

  return { response, fullResponse, isLoading, error, sendMessage, stopGeneration, retryInfo };
}
