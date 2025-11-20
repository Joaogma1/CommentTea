/**
 * @interface IStorage
 * @description Contract for storage adapters
 * 
 * Design Decision: Abstraction allows switching from chrome.storage.local to
 * IndexedDB, Firebase, or any other storage backend without changing business logic.
 * This follows the Dependency Inversion Principle - high-level modules depend on
 * abstractions, not concrete implementations.
 */
export class IStorage {
  /**
   * @abstract
   * @description Saves a value to storage
   * @param {string} key - Storage key
   * @param {any} value - Value to store (will be JSON serialized)
   * @returns {Promise<void>}
   * @throws {Error} If not implemented by subclass
   */
  async save(key, value) {
    throw new Error('IStorage.save() must be implemented by subclass');
  }

  /**
   * @abstract
   * @description Retrieves a value from storage
   * @param {string} key - Storage key
   * @returns {Promise<any>} Retrieved value or undefined if not found
   * @throws {Error} If not implemented by subclass
   */
  async get(key) {
    throw new Error('IStorage.get() must be implemented by subclass');
  }

  /**
   * @abstract
   * @description Removes a value from storage
   * @param {string} key - Storage key
   * @returns {Promise<void>}
   * @throws {Error} If not implemented by subclass
   */
  async remove(key) {
    throw new Error('IStorage.remove() must be implemented by subclass');
  }

  /**
   * @abstract
   * @description Retrieves all storage keys
   * @returns {Promise<string[]>} Array of all storage keys
   * @throws {Error} If not implemented by subclass
   */
  async getAllKeys() {
    throw new Error('IStorage.getAllKeys() must be implemented by subclass');
  }

  /**
   * @abstract
   * @description Clears all data from storage
   * @returns {Promise<void>}
   * @throws {Error} If not implemented by subclass
   */
  async clear() {
    throw new Error('IStorage.clear() must be implemented by subclass');
  }
}

