/// <reference lib="webworker" />

// This is a placeholder worker. The full implementation will be done in a later step.
// For now, it just demonstrates the connection is established.

addEventListener('message', ({ data }) => {
  // Respond to emit messages from the LocalSocket
  if (data && data.id) {
    const response = {
      id: data.id,
      message: 'ok',
      data: `Worker received: ${data.message}`
    };
    postMessage(response);
  }
});
