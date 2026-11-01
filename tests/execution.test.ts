import { describe, it, expect } from "vitest";
import { executeRemote } from "../services/execution";

describe("Multi-language execution engine", () => {
  it("executes valid Python code and handles standard input", async () => {
    const result = await executeRemote({
      languageId: "python",
      source: "name = input()\nprint(f'Hello, {name}!')",
      stdin: "Codeverse\n",
    });

    expect(result.status).toBe("SUCCEEDED");
    expect(result.stdout.trim()).toBe("Hello, Codeverse!");
    expect(result.exitCode).toBe(0);
    expect(result.runtimeVersion).toContain("Python");
  });

  it("captures Python syntax errors cleanly", async () => {
    const result = await executeRemote({
      languageId: "python",
      source: "def broken(\n  print('missing paren'",
    });

    expect(result.status).toBe("FAILED");
    expect(result.exitCode).not.toBe(0);
    expect(result.compilerErrors.length + result.stderr.length).toBeGreaterThan(0);
  });

  it("executes valid Java code and handles standard input", async () => {
    const result = await executeRemote({
      languageId: "java",
      source: `
import java.util.Scanner;
public class Main {
  public static void main(String[] args) {
    Scanner sc = new Scanner(System.in);
    System.out.println("Java output: " + sc.nextLine());
  }
}
      `.trim(),
      stdin: "World\n",
    });

    expect(result.status).toBe("SUCCEEDED");
    expect(result.stdout.trim()).toBe("Java output: World");
    expect(result.exitCode).toBe(0);
    expect(result.runtimeVersion).toContain("Java");
  });

  it("handles unsupported languages with clear guidance when Piston is not set", async () => {
    const result = await executeRemote({
      languageId: "bash",
      source: "echo 'hello'",
    });

    expect(result.status).toBe("UNAVAILABLE");
    expect(result.stderr).toContain("requires an isolated compiler service");
  });
});

