// ============================================================================
// Collection Helpers - Utility functions for collections
// Replaces underscore.js functions used in Wekan
// ============================================================================

// ============================================================================
// findWhere
// ============================================================================
export function findWhere(array, properties) {
  if (!Array.isArray(array) || array.length === 0) {
    return undefined;
  }

  const keys = Object.keys(properties);
  if (keys.length === 0) {
    return array[0];
  }

  for (let i = 0; i < array.length; i++) {
    const item = array[i];
    let matches = true;

    for (const key of keys) {
      if (item[key] !== properties[key]) {
        matches = false;
        break;
      }
    }

    if (matches) {
      return item;
    }
  }

  return undefined;
}

// ============================================================================
// where
// ============================================================================
export function where(array, properties) {
  if (!Array.isArray(array) {
    return [];
  }

  const keys = Object.keys(properties);
  if (keys.length === 0) {
    return [...array];
  }

  return array.filter((item) => {
    for (const key of keys) {
      if (item[key] !== properties[key]) {
        return false;
      }
    }
    return true;
  };
}

// ============================================================================
// uniqBy
// ============================================================================
export function uniqBy(array, iteratee) {
  if (!Array.isArray(array)) {
    return [];
  }

  const seen = new Set();
  const result = [];

  const getKey = typeof iteratee === 'function'
    ? iteratee
    : (item) => item[iteratee];

  for (const item of array) {
    const key = getKey(item);
    if (!seen.has(key)) {
      seen.add(key);
      result.push(item);
    }
  }

  return result;
}

// ============================================================================
// groupBy
// ============================================================================
export function groupBy(array, iteratee) {
  if (!Array.isArray(array)) {
    return {};
  }

  const result = {};
  const getKey = typeof iteratee === 'function'
    ? iteratee
    : (item) => item[iteratee];

  for (const item of array) {
    const key = getKey(item);
    if (!result[key]) {
      result[key] = [];
    }
    result[key].push(item);
  }

  return result;
}

// ============================================================================
// indexBy
// ============================================================================
export function indexBy(array, iteratee) {
  if (!Array.isArray(array)) {
    return {};
  }

  const result = {};
  const getKey = typeof iteratee === 'function'
    ? iteratee
    : (item) => item[iteratee];

  for (const item of array) {
    const key = getKey(item);
    result[key] = item;
  }

  return result;
}

// ============================================================================
// debounce
// ============================================================================
export function debounce(func, wait, immediate) {
  let timeout;

  return function executedFunction(...args) {
    const context = this;

    const later = () => {
      timeout = null;
      if (!immediate) {
        func.apply(context, args);
      }
    };

    const callNow = immediate && !timeout;
    clearTimeout(timeout);
    timeout = setTimeout(later, wait);

    if (callNow) {
      func.apply(context, args);
    }
  };
}

// ============================================================================
// once
// ============================================================================
export function once(func) {
  let called = false;
  let result;

  return function(...args) {
    if (!called) {
      called = true;
      result = func.apply(this, args);
    }
    return result;
  };
}

// ============================================================================
// Default export
// ============================================================================
export default {
  findWhere,
  where,
  uniqBy,
  groupBy,
  indexBy,
  debounce,
  once,
};
