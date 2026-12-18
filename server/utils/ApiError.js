export class ApiError extends Error {
  /**
   * @param {number} statusCode
   * @param {string} message - safe to show to the user
   * @param {object} [extra] - e.g. { fieldErrors: { company: '...' } }
   */
  constructor(statusCode, message, extra = {}) {
    super(message);
    this.statusCode = statusCode;
    this.extra = extra;
  }
}
