const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const Product = require('../models/Product');

// In-memory cart storage (use Redis in production)
const carts = new Map();

const getCart = (userId) => {
  if (!carts.has(userId)) {
    carts.set(userId, { items: [] });
  }
  return carts.get(userId);
};

const calculateTotals = async (cart) => {
  let subtotal = 0;

  for (const item of cart.items) {
    const product = await Product.findByPk(item.productId);
    if (product) {
      subtotal += product.price * item.quantity;
    }
  }

  const tax = subtotal * 0.1;
  const total = subtotal + tax;

  return { subtotal, tax, total };
};

// Get cart
router.get('/', auth, async (req, res) => {
  try {
    const cart = getCart(req.user.id);

    const cartWithProducts = [];
    for (const item of cart.items) {
      const product = await Product.findByPk(item.productId);
      if (product) {
        cartWithProducts.push({
          ...item,
          product
        });
      }
    }

    const totals = await calculateTotals({ items: cartWithProducts });

    res.json({
      items: cartWithProducts,
      ...totals
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch cart' });
  }
});

// Add to cart
router.post('/', auth, async (req, res) => {
  try {
    const { productId, quantity = 1 } = req.body;

    // Verify product exists
    const product = await Product.findByPk(productId);
    if (!product) {
      return res.status(404).json({ error: 'Product not found' });
    }

    if (product.stock < quantity) {
      return res.status(400).json({ error: 'Insufficient stock' });
    }

    const cart = getCart(req.user.id);
    const existingItem = cart.items.find(item => item.productId === productId);

    if (existingItem) {
      existingItem.quantity += quantity;
    } else {
      cart.items.push({
        id: `${req.user.id}-${productId}`,
        productId,
        quantity
      });
    }

    res.json({ message: 'Item added to cart', cart });
  } catch (error) {
    res.status(500).json({ error: 'Failed to add to cart' });
  }
});

// Update cart item quantity
router.put('/items/:itemId', auth, async (req, res) => {
  try {
    const { quantity } = req.body;
    const cart = getCart(req.user.id);
    const item = cart.items.find(i => i.id === req.params.itemId);

    if (!item) {
      return res.status(404).json({ error: 'Item not found' });
    }

    if (quantity <= 0) {
      cart.items = cart.items.filter(i => i.id !== req.params.itemId);
    } else {
      item.quantity = quantity;
    }

    res.json({ message: 'Cart updated', cart });
  } catch (error) {
    res.status(500).json({ error: 'Failed to update cart' });
  }
});

// Remove from cart
router.delete('/items/:itemId', auth, async (req, res) => {
  try {
    const cart = getCart(req.user.id);
    cart.items = cart.items.filter(item => item.id !== req.params.itemId);

    res.json({ message: 'Item removed from cart', cart });
  } catch (error) {
    res.status(500).json({ error: 'Failed to remove from cart' });
  }
});

// Clear cart
router.delete('/', auth, async (req, res) => {
  try {
    carts.set(req.user.id, { items: [] });
    res.json({ message: 'Cart cleared' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to clear cart' });
  }
});

module.exports = router;
