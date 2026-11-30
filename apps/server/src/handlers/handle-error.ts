export const handleError = (error: unknown): Response => {
  console.error(
    "[server] unhandled error",
    error instanceof Error
      ? { error: error.message, stack: error.stack }
      : { error },
  );

  return Response.json({ error: "internal_error" }, { status: 500 });
};
