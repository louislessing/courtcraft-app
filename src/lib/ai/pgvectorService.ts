/**
 * ⚠️  TRADE SECRET — CONFIDENTIAL
 * CourtCraft Advocate
 * Asset ID: TS-016 (per Trade Secrets Register v1.0, dated 07 June 2026)
 * Asset Name: pgvector Pipeline + G11 Benchmark Framework
 * Legal Basis: UK Trade Secrets (Enforcement, etc.) Regulations 2018 (SI 2018/597)
 * No access, copying, disclosure, or distribution without written NDA naming this asset by ID.
 * Violations subject to legal action under SI 2018/597 and the Computer Misuse Act 1990.
 *
 * CourtCraft Advocate™ — pgvector Embedding Service
 * © 2024–2026 CourtCraft Advocate Ltd. All rights reserved.
 *
 * Supabase pgvector embedding storage and retrieval pipeline.
 * Uses voyage-3.5 (1024 dimensions) for UK legal semantic search.
 * Server-side only — never imported client-side.
 */

if (typeof window !== 'undefined') {
  throw new Error('[CourtCraft] pgvector service must only be accessed server-side.');
}

import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { EMBEDDING_MODEL, EMBEDDING_PROVIDER } from './proprietaryPrompts';

export interface EmbeddingRecord {
  id: string;
  content_type: string;
  content_id: string | null;
  content_text: string;
  embedding: number[];
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface SimilarityResult {
  id: string;
  content_type: string;
  content_id: string | null;
  content_text: string;
  metadata: Record<string, unknown>;
  similarity: number;
}

/**
 * Create a server-side Supabase client for pgvector operations.
 * Uses service role for embedding writes (bypasses RLS).
 */
function createServiceClient() {
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    {
      cookies: {
        getAll: () => [],
        setAll: () => {},
      },
    }
  );
}

/**
 * Generate an embedding vector using the configured provider.
 * Currently supports: voyageai (voyage-3.5), openai (text-embedding-3-small)
 *
 * @param text - Text to embed
 * @param inputType - 'document' for storage, 'query' for retrieval
 */
export async function generateEmbedding(
  text: string,
  inputType: 'document' | 'query' = 'document'
): Promise<number[]> {
  const cleanText = text.trim().slice(0, 32000); // voyage-3.5 context limit

  if (EMBEDDING_PROVIDER === 'voyageai') {
    const response = await fetch('https://api.voyageai.com/v1/embeddings', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${process.env.VOYAGE_API_KEY}`,
      },
      body: JSON.stringify({
        model: EMBEDDING_MODEL,
        input: [cleanText],
        input_type: inputType,
      }),
    });

    if (!response.ok) {
      const err = await response.text();
      throw new Error(`VoyageAI embedding error: ${err}`);
    }

    const data = await response.json();
    return data.data[0].embedding as number[];
  }

  // Fallback: OpenAI text-embedding-3-small (1536 dims — note: different from voyage-3.5 1024)
  const response = await fetch('https://api.openai.com/v1/embeddings', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${process.env.NEXT_PUBLIC_OPENAI_API_KEY}`,
    },
    body: JSON.stringify({
      model: 'text-embedding-3-small',
      input: cleanText,
    }),
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`OpenAI embedding error: ${err}`);
  }

  const data = await response.json();
  return data.data[0].embedding as number[];
}

/**
 * Store an embedding in the document_embeddings table.
 *
 * @param contentType - Type of content (e.g., 'case_note', 'document', 'chat_message', 'legal_knowledge')
 * @param contentId - ID of the source record (nullable for knowledge base entries)
 * @param contentText - The text that was embedded
 * @param embedding - The embedding vector
 * @param metadata - Additional metadata (user_id, case_id, etc.)
 */
export async function storeEmbedding(
  contentType: string,
  contentId: string | null,
  contentText: string,
  embedding: number[],
  metadata: Record<string, unknown> = {}
): Promise<string> {
  const supabase = createServiceClient();

  const { data, error } = await supabase
    .from('document_embeddings')
    .insert({
      content_type: contentType,
      content_id: contentId,
      content_text: contentText.slice(0, 10000), // Store truncated text for reference
      embedding,
      metadata,
    })
    .select('id')
    .single();

  if (error) throw new Error(`Failed to store embedding: ${error.message}`);
  return data.id;
}

/**
 * Embed and store content in one operation.
 */
export async function embedAndStore(
  contentType: string,
  contentId: string | null,
  contentText: string,
  metadata: Record<string, unknown> = {}
): Promise<string> {
  const embedding = await generateEmbedding(contentText, 'document');
  return storeEmbedding(contentType, contentId, contentText, embedding, metadata);
}

/**
 * Retrieve semantically similar documents using cosine similarity.
 *
 * @param queryText - The query text to search for
 * @param options - Search options
 */
export async function retrieveSimilar(
  queryText: string,
  options: {
    contentTypes?: string[];
    userId?: string;
    caseId?: string;
    matchThreshold?: number;
    matchCount?: number;
  } = {}
): Promise<SimilarityResult[]> {
  const {
    contentTypes,
    userId,
    caseId,
    matchThreshold = 0.7,
    matchCount = 5,
  } = options;

  const supabase = createServiceClient();
  const queryEmbedding = await generateEmbedding(queryText, 'query');

  const { data, error } = await supabase.rpc('match_document_embeddings', {
    query_embedding: queryEmbedding,
    match_threshold: matchThreshold,
    match_count: matchCount,
    filter_content_types: contentTypes || null,
    filter_user_id: userId || null,
    filter_case_id: caseId || null,
  });

  if (error) throw new Error(`Similarity search error: ${error.message}`);
  return (data || []) as SimilarityResult[];
}

/**
 * Delete all embeddings for a specific user (Article 17 — Right to Erasure).
 * Called as part of the full account deletion workflow.
 */
export async function deleteUserEmbeddings(userId: string): Promise<void> {
  const supabase = createServiceClient();
  const { error } = await supabase
    .from('document_embeddings')
    .delete()
    .eq('metadata->>user_id', userId);

  if (error) throw new Error(`Failed to delete user embeddings: ${error.message}`);
}

/**
 * Get embedding statistics for a user (for data export / Article 20).
 */
export async function getUserEmbeddingStats(userId: string): Promise<{
  total: number;
  byType: Record<string, number>;
}> {
  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from('document_embeddings')
    .select('content_type')
    .eq('metadata->>user_id', userId);

  if (error) return { total: 0, byType: {} };

  const byType: Record<string, number> = {};
  (data || []).forEach((row) => {
    byType[row.content_type] = (byType[row.content_type] || 0) + 1;
  });

  return { total: data?.length || 0, byType };
}
