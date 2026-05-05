// ============================================================================
// DataCache - Caching layer for database queries
//
// This class provides caching for database queries with automatic
// cache invalidation on the client side (reactive).
// ============================================================================

import { Meteor } from 'meteor/meteor';
import { Tracker } from 'meteor/tracker';

// ============================================================================
// DataCache Class
// ============================================================================
export class DataCache {
  constructor(loader, options = {}) {
    this.loader = loader;
    this.cache = new Map();
    this.dependencies = new Map();
    this.options = {
      ttl: options.ttl || 0,
      maxSize: options.maxSize || 1000,
      ...options,
    };

    // On client, set up autorun to invalidate cache when data changes
    if (Meteor.isClient) {
      this._setupClientAutoInvalidation();
    }
  }

  get(key) {
    // Check if value is in cache
    if (this.cache.has(key)) {
      const cached = this.cache.get(key);

      // Check TTL if set
      if (this.options.ttl > 0) {
        const now = Date.now();
        if (now - cached.timestamp > this.options.ttl) {
          this.cache.delete(key);
          this.dependencies.delete(key);
          return this._load(key);
        }
      }

      // Register dependency on client
      if (Meteor.isClient && this.dependencies.has(key)) {
        this.dependencies.get(key).depend();
      }

      return cached.value;
    }

    // Not in cache, load it
    return this._load(key);
  }

  set(key, value) {
    // Check max size
    if (this.cache.size >= this.options.maxSize) {
      // Remove oldest entry
      const firstKey = this.cache.keys().next().value;
      this.cache.delete(firstKey);
      this.dependencies.delete(firstKey);
    }

    // Store in cache
    this.cache.set(key, {
      value,
      timestamp: Date.now(),
    });

    // Create dependency on client
    if (Meteor.isClient) {
      const dep = this.dependencies.get(key) || new Tracker.Dependency();
      this.dependencies.set(key, dep);
      dep.changed();
    }

    return value;
  }

  has(key) {
    if (!this.cache.has(key)) {
      return false;
    }

    // Check TTL if set
    if (this.options.ttl > 0) {
      const cached = this.cache.get(key);
      const now = Date.now();
      if (now - cached.timestamp > this.options.ttl) {
        this.cache.delete(key);
        this.dependencies.delete(key);
        return false;
      }
    }

    return true;
  }

  clear() {
    this.cache.clear();
    this.dependencies.clear();
  }

  invalidate(key) {
    this.cache.delete(key);
    if (Meteor.isClient && this.dependencies.has(key)) {
      this.dependencies.get(key).changed();
    }
    this.dependencies.delete(key);
  }

  _load(key) {
    const value = this.loader(key);
    this.set(key, value);
    return value;
  }

  _setupClientAutoInvalidation() {
    // On client, we rely on Tracker.Dependency for invalidation
    // The cache is invalidated when changed() is called
  }

  // For compatibility with existing code
  getSize() {
    return this.cache.size;
  }

  getKeys() {
    return Array.from(this.cache.keys());
  }
}

// ============================================================================
// Default export
// ============================================================================
export default DataCache;

// ============================================================================
// Global export for backward compatibility
// ============================================================================
if (typeof window !== 'undefined') {
  window.DataCache = DataCache;
}
