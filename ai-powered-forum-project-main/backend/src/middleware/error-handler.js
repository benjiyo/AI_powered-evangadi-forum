import { StatusCodes } from 'http-status-codes';

export const notFoundHandler = (req, res) => {
  return res.status(StatusCodes.NOT_FOUND).json({
    success: false,
    message: `Route ${req.method} ${req.originalUrl} not found`,
    msg: `Route ${req.method} ${req.originalUrl} not found`,
    requestId: req.id,
  });
};

export const errorHandler = (err, req, res, next) => {
  const isProd = process.env.NODE_ENV === 'production';

  let customError = {
    statusCode: err.statusCode || StatusCodes.INTERNAL_SERVER_ERROR,
    msg: err.message || 'Something went wrong, try again later',
  };

  if (err?.code === 'ER_DUP_ENTRY') {
    customError.statusCode = StatusCodes.BAD_REQUEST;
    customError.msg = 'Duplicate value entered for a unique field';
  } else if (err?.type === 'entity.too.large') {
    customError.statusCode = StatusCodes.REQUEST_TOO_LONG;
    customError.msg = 'Request payload is too large';
  } else if (err?.name === 'SyntaxError' && err?.status === 400) {
    customError.statusCode = StatusCodes.BAD_REQUEST;
    customError.msg = 'Invalid JSON payload';
  }

  if (customError.statusCode >= 500) {
    console.error(`[Error] [${req.id || 'no-id'}]`, err);
    if (isProd) {
      customError.msg = 'Internal server error. Please try again later.';
    }
  }

  return res.status(customError.statusCode).json({
    success: false,
    message: customError.msg,
    msg: customError.msg,
    requestId: req.id,
  });
};
