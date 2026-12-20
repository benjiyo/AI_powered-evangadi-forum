import crypto from 'crypto';

/**
 * Attaches a unique request ID and logs request completion timing.
 */
export const requestLogger = (req, res, next) => {
  const requestId = req.headers['x-request-id'] || crypto.randomUUID();
  req.id = requestId;
  res.setHeader('X-Request-Id', requestId);

  const start = process.hrtime.bigint();

  res.on('finish', () => {
    const durationMs = Number(process.hrtime.bigint() - start) / 1_000_000;
    const status = res.statusCode;
    const level = status >= 500 ? 'ERROR' : status >= 400 ? 'WARN' : 'INFO';
    if (process.env.NODE_ENV !== 'test') {
      console.log(
        `[${new Date().toISOString()}] [${level}] [${requestId.slice(0, 8)}] ${req.method} ${req.originalUrl} ${status} - ${durationMs.toFixed(1)}ms`
      );
    }
  });

  next();
};
