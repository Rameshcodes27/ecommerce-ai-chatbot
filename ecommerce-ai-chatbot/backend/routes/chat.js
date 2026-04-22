const express = require('express');
const router = express.Router();
const { Anthropic } = require('@anthropic-ai/sdk');
const auth = require('../middleware/auth');

const client = new Anthropic();

// Chat endpoint with Claude API
router.post('/', auth, async (req, res) => {
  try {
    const { message, conversationHistory = [] } = req.body;

    const messages = [
      ...conversationHistory,
      {
        role: 'user',
        content: message
      }
    ];

    const response = await client.messages.create({
      model: 'claude-3-5-sonnet-20241022',
      max_tokens: 1024,
      system: `You are a helpful e-commerce customer support assistant. 
               You help customers with product inquiries, order status, 
               recommendations, and general support. Be friendly and professional.`,
      messages: messages
    });

    const assistantMessage = response.content[0].text;

    res.json({
      message: assistantMessage,
      conversationHistory: [
        ...messages,
        {
          role: 'assistant',
          content: assistantMessage
        }
      ]
    });
  } catch (error) {
    console.error('Claude API Error:', error);
    res.status(500).json({ error: 'Chat service unavailable' });
  }
});

module.exports = router;
