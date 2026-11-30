import { afterEach, describe, expect, it, mock, spyOn } from "bun:test";
import { handleError } from "./handle-error";

describe("handleError", () => {
  afterEach(() => {
    mock.restore();
  });

  it("responds with a structured 500 that hides the error details", async () => {
    spyOn(console, "error").mockImplementation(() => undefined);

    const response = handleError(new Error("cannot read /srv/skills"));

    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: "internal_error" });
  });

  it("logs the message and stack of an error", () => {
    const errorSpy = spyOn(console, "error").mockImplementation(
      () => undefined,
    );
    const error = new Error("permission denied");

    handleError(error);

    expect(errorSpy).toHaveBeenCalledWith("[server] unhandled error", {
      error: "permission denied",
      stack: error.stack,
    });
  });

  it("logs a thrown value that is not an error as it is", () => {
    const errorSpy = spyOn(console, "error").mockImplementation(
      () => undefined,
    );

    handleError("permission denied");

    expect(errorSpy).toHaveBeenCalledWith("[server] unhandled error", {
      error: "permission denied",
    });
  });
});
