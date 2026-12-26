import { NextFunction, Request, RequestHandler, Response } from "express";

export class HttpError extends Error {
  statusCode: number;
  code?: string;

  constructor(statusCode: number, message: string, code?: string) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    Object.setPrototypeOf(this, HttpError.prototype);
  }
}

export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<void> | void
): RequestHandler {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof HttpError) {
    res.status(err.statusCode).json({
      error: err.message,
      ...(err.code ? { code: err.code } : {}),
    });
    return;
  }

  const maybeErr = err as {
    name?: string;
    code?: number;
    status?: number;
    message?: string;
    type?: string;
  };

  if (maybeErr?.type === "entity.parse.failed" || maybeErr?.status === 400) {
    res.status(400).json({ error: "Invalid JSON request body" });
    return;
  }

  if (maybeErr?.code === 11000) {
    res.status(409).json({ error: "Duplicate resource conflict" });
    return;
  }

  if (maybeErr?.name === "ValidationError") {
    res.status(400).json({ error: maybeErr.message || "Validation failed" });
    return;
  }

  if (maybeErr?.name === "CastError") {
    res.status(400).json({ error: "Invalid identifier format" });
    return;
  }

  console.error("Unhandled backend error:", err);
  res.status(500).json({ error: "Internal server error" });
}
