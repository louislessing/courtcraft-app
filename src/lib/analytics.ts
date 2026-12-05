declare global {
  interface Window {
    gtag: (...args: unknown[]) => void;
    dataLayer: unknown[];
  }
}

export function trackEvent(
  eventName: string,
  eventParams: Record<string, unknown> = {}
): void {
  if (typeof window !== 'undefined' && typeof window.gtag === 'function') {
    window.gtag('event', eventName, eventParams);
  }
}

// ── Specific tracking helpers ────────────────────────────────────────────────

export function trackSignup(method: string = 'email'): void {
  trackEvent('sign_up', { method });
}

export function trackLogin(method: string = 'email'): void {
  trackEvent('login', { method });
}

export function trackSubscriptionConversion(params: {
  currency: string;
  value: number;
  plan?: string;
}): void {
  trackEvent('purchase', {
    currency: params.currency,
    value: params.value,
    items: [
      {
        item_id: 'courtcraft_subscription',
        item_name: params.plan || 'CourtCraft Advocate Monthly',
        price: params.value,
        quantity: 1,
      },
    ],
  });
  // Also fire a dedicated conversion event
  trackEvent('subscription_conversion', {
    currency: params.currency,
    value: params.value,
    plan: params.plan || 'monthly',
  });
}

// ── Subscription Lifecycle Tracking ─────────────────────────────────────────

/**
 * Fired when a user completes account registration.
 * Maps to GA4 recommended event: sign_up
 */
export function trackSignupComplete(params: {
  method?: string;
  currency?: string;
}): void {
  trackEvent('sign_up', {
    method: params.method || 'email',
    currency: params.currency || 'GBP',
  });
}

/**
 * Fired when a free-tier user sends their first AI question.
 * This marks the key activation moment for the 1-question offer.
 */
export function trackFirstQuestionUsed(params: {
  userId?: string;
  caseType?: string;
}): void {
  trackEvent('first_question_used', {
    user_id: params.userId || 'unknown',
    case_type: params.caseType || 'unknown',
    offer_type: '1_free_question',
  });
}

/**
 * Fired when a user initiates the Stripe checkout flow.
 * Maps to GA4 recommended event: begin_checkout
 */
export function trackBeginCheckout(params: {
  currency: string;
  value: number;
  userId?: string;
}): void {
  trackEvent('begin_checkout', {
    currency: params.currency.toUpperCase(),
    value: params.value,
    items: [
      {
        item_id: 'courtcraft_subscription',
        item_name: 'CourtCraft Advocate Monthly',
        price: params.value,
        quantity: 1,
      },
    ],
    user_id: params.userId || 'unknown',
  });
}

/**
 * Fired on the /payment/success page once payment is confirmed.
 * Maps to GA4 recommended event: purchase
 */
export function trackPaymentSuccess(params: {
  currency: string;
  value: number;
  transactionId?: string;
  userId?: string;
}): void {
  trackEvent('purchase', {
    transaction_id: params.transactionId || `cc_${Date.now()}`,
    currency: params.currency.toUpperCase(),
    value: params.value,
    items: [
      {
        item_id: 'courtcraft_subscription',
        item_name: 'CourtCraft Advocate Monthly',
        price: params.value,
        quantity: 1,
      },
    ],
    user_id: params.userId || 'unknown',
  });
  // Dedicated subscription event for funnel reporting
  trackEvent('subscription_payment_success', {
    currency: params.currency.toUpperCase(),
    value: params.value,
    user_id: params.userId || 'unknown',
  });
}

/**
 * Fired when a subscription is cancelled (cancel_at_period_end set to true).
 */
export function trackSubscriptionCancelled(params: {
  userId?: string;
  plan?: string;
  currency?: string;
  value?: number;
}): void {
  trackEvent('subscription_cancelled', {
    user_id: params.userId || 'unknown',
    plan: params.plan || 'monthly',
    currency: params.currency?.toUpperCase() || 'GBP',
    value: params.value || 0,
  });
}

export function trackDocumentBuilderUsage(params: {
  action: 'template_selected' | 'ai_message_sent' | 'draft_saved' | 'document_previewed';
  template?: string;
}): void {
  trackEvent('document_builder_usage', {
    action: params.action,
    template_id: params.template || 'unknown',
  });
}

// ── AI Assistant Engagement Tracking ────────────────────────────────────────

export function trackAIQuestionAsked(params: {
  caseType?: string;
  messageLength?: number;
  sessionId?: string;
}): void {
  trackEvent('ai_question_asked', {
    case_type: params.caseType || 'unknown',
    message_length: params.messageLength || 0,
    session_id: params.sessionId || 'dashboard',
  });
}

export function trackAIResponseReceived(params: {
  responseTimeMs: number;
  caseType?: string;
  sessionId?: string;
}): void {
  trackEvent('ai_response_received', {
    response_time_ms: params.responseTimeMs,
    case_type: params.caseType || 'unknown',
    session_id: params.sessionId || 'dashboard',
  });
}

export function trackAIFeatureAdoption(params: {
  feature: 'case_context_loaded' | 'chat_history_loaded' | 'streaming_response' | 'chat_cleared' | 'file_upload_used';
  caseType?: string;
}): void {
  trackEvent('ai_feature_adoption', {
    feature: params.feature,
    case_type: params.caseType || 'unknown',
  });
}

export function trackAICaseTypeDiscussed(params: {
  caseType: string;
  questionCount?: number;
}): void {
  trackEvent('ai_case_type_discussed', {
    case_type: params.caseType,
    question_count: params.questionCount || 1,
  });
}
