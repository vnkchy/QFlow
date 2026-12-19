const env = require('../config/env');

function queueCalledPayload(queue) {
  return {
    queue_id: Number(queue.id),
    queue_code: queue.queue_code,
    queue_date: queue.queue_date,
    status: queue.status,
    business_id: queue.business_id == null ? null : Number(queue.business_id),
    business_name: queue.business_name || null,
    service_name: queue.service_name || null,
    counter_name: queue.counter_name || null,
    customer_id: queue.customer_id == null ? null : Number(queue.customer_id),
    called_at: queue.called_at || null,
    call_expires_at: queue.call_expires_at || null,
    recall_count: Number(queue.recall_count) || 0,
    requeue_count: Number(queue.requeue_count) || 0
  };
}

// Hook siap pakai untuk relay FCM/cloud function. Tidak memblokir alur antrean.
function notifyQueueCalled(queue) {
  const url = env.push.webhookUrl;
  if (!url) return;
  const headers = { 'Content-Type': 'application/json' };
  if (env.push.webhookToken) headers.Authorization = `Bearer ${env.push.webhookToken}`;

  const body = JSON.stringify({
    event: 'queue.called',
    sent_at: new Date().toISOString(),
    data: queueCalledPayload(queue)
  });

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), env.push.timeoutMs);
  fetch(url, { method: 'POST', headers, body, signal: controller.signal })
    .then((response) => {
      if (!response.ok) console.warn(`[push] webhook HTTP ${response.status}`);
    })
    .catch((error) => {
      console.warn(`[push] webhook gagal: ${error.message}`);
    })
    .finally(() => clearTimeout(timer));
}

module.exports = { notifyQueueCalled, queueCalledPayload };
