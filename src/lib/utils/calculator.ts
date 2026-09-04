/**
 * Dependency-free scientific expression evaluator (shunting-yard + RPN).
 * No `eval`, works offline, used by the calculator tool and question toolbar.
 */

export type AngleMode = "deg" | "rad";

type Token = { type: "num" | "op" | "func" | "paren" | "sep"; value: string };

const FUNCTIONS = new Set([
  "sin", "cos", "tan", "asin", "acos", "atan", "sinh", "cosh", "tanh",
  "log", "ln", "sqrt", "cbrt", "exp", "abs", "round", "floor", "ceil",
]);

const PRECEDENCE: Record<string, number> = { "+": 1, "-": 1, "*": 2, "/": 2, "%": 2, "^": 4, "u-": 5, "!": 6 };
const RIGHT_ASSOC = new Set(["^", "u-"]);

function tokenize(input: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  const src = input.replace(/\s+/g, "").replace(/×/g, "*").replace(/÷/g, "/").replace(/−/g, "-");

  while (i < src.length) {
    const char = src[i];

    if (/[0-9.]/.test(char)) {
      let num = "";
      while (i < src.length && /[0-9.eE]/.test(src[i])) {
        if ((src[i] === "e" || src[i] === "E") && !/[0-9]/.test(src[i + 1] ?? "") && src[i + 1] !== "-") break;
        num += src[i];
        i += 1;
      }
      tokens.push({ type: "num", value: num });
      continue;
    }

    if (/[a-zA-Z]/.test(char)) {
      let name = "";
      while (i < src.length && /[a-zA-Z0-9]/.test(src[i])) {
        name += src[i];
        i += 1;
      }
      const lower = name.toLowerCase();
      if (lower === "pi" || lower === "π") tokens.push({ type: "num", value: String(Math.PI) });
      else if (lower === "e") tokens.push({ type: "num", value: String(Math.E) });
      else if (FUNCTIONS.has(lower)) tokens.push({ type: "func", value: lower });
      else throw new Error(`Unknown symbol "${name}"`);
      continue;
    }

    if (char === "π") {
      tokens.push({ type: "num", value: String(Math.PI) });
      i += 1;
      continue;
    }

    if ("+-*/^%!".includes(char)) {
      const prev = tokens[tokens.length - 1];
      const isUnary =
        char === "-" && (!prev || prev.type === "op" || (prev.type === "paren" && prev.value === "(") || prev.type === "sep");
      tokens.push({ type: "op", value: isUnary ? "u-" : char });
      i += 1;
      continue;
    }

    if (char === "(" || char === ")") {
      tokens.push({ type: "paren", value: char });
      i += 1;
      continue;
    }

    if (char === ",") {
      tokens.push({ type: "sep", value: "," });
      i += 1;
      continue;
    }

    throw new Error(`Unexpected character "${char}"`);
  }

  return tokens;
}

function toRpn(tokens: Token[]): Token[] {
  const output: Token[] = [];
  const stack: Token[] = [];

  for (const token of tokens) {
    if (token.type === "num") output.push(token);
    else if (token.type === "func") stack.push(token);
    else if (token.type === "op") {
      while (stack.length) {
        const top = stack[stack.length - 1];
        if (
          (top.type === "op" &&
            (PRECEDENCE[top.value] > PRECEDENCE[token.value] ||
              (PRECEDENCE[top.value] === PRECEDENCE[token.value] && !RIGHT_ASSOC.has(token.value)))) ||
          top.type === "func"
        ) {
          output.push(stack.pop()!);
        } else break;
      }
      stack.push(token);
    } else if (token.value === "(") stack.push(token);
    else if (token.value === ")") {
      while (stack.length && stack[stack.length - 1].value !== "(") output.push(stack.pop()!);
      if (!stack.length) throw new Error("Unbalanced brackets");
      stack.pop();
      if (stack.length && stack[stack.length - 1].type === "func") output.push(stack.pop()!);
    }
  }

  while (stack.length) {
    const token = stack.pop()!;
    if (token.value === "(") throw new Error("Unbalanced brackets");
    output.push(token);
  }
  return output;
}

function factorial(n: number): number {
  if (n < 0 || !Number.isInteger(n)) throw new Error("Factorial needs a non-negative integer");
  if (n > 170) return Infinity;
  let result = 1;
  for (let i = 2; i <= n; i += 1) result *= i;
  return result;
}

function applyFunction(name: string, value: number, mode: AngleMode): number {
  const toRad = (v: number) => (mode === "deg" ? (v * Math.PI) / 180 : v);
  const fromRad = (v: number) => (mode === "deg" ? (v * 180) / Math.PI : v);

  switch (name) {
    case "sin": return Math.sin(toRad(value));
    case "cos": return Math.cos(toRad(value));
    case "tan": return Math.tan(toRad(value));
    case "asin": return fromRad(Math.asin(value));
    case "acos": return fromRad(Math.acos(value));
    case "atan": return fromRad(Math.atan(value));
    case "sinh": return Math.sinh(value);
    case "cosh": return Math.cosh(value);
    case "tanh": return Math.tanh(value);
    case "log": return Math.log10(value);
    case "ln": return Math.log(value);
    case "sqrt": return Math.sqrt(value);
    case "cbrt": return Math.cbrt(value);
    case "exp": return Math.exp(value);
    case "abs": return Math.abs(value);
    case "round": return Math.round(value);
    case "floor": return Math.floor(value);
    case "ceil": return Math.ceil(value);
    default: throw new Error(`Unknown function ${name}`);
  }
}

export function evaluateExpression(expression: string, mode: AngleMode = "rad"): number {
  if (!expression.trim()) throw new Error("Enter an expression");
  const rpn = toRpn(tokenize(expression));
  const stack: number[] = [];

  for (const token of rpn) {
    if (token.type === "num") {
      stack.push(Number(token.value));
      continue;
    }
    if (token.type === "func") {
      const value = stack.pop();
      if (value === undefined) throw new Error("Malformed expression");
      stack.push(applyFunction(token.value, value, mode));
      continue;
    }
    if (token.value === "u-") {
      const value = stack.pop();
      if (value === undefined) throw new Error("Malformed expression");
      stack.push(-value);
      continue;
    }
    if (token.value === "!") {
      const value = stack.pop();
      if (value === undefined) throw new Error("Malformed expression");
      stack.push(factorial(value));
      continue;
    }
    const b = stack.pop();
    const a = stack.pop();
    if (a === undefined || b === undefined) throw new Error("Malformed expression");
    switch (token.value) {
      case "+": stack.push(a + b); break;
      case "-": stack.push(a - b); break;
      case "*": stack.push(a * b); break;
      case "/": stack.push(a / b); break;
      case "%": stack.push(a % b); break;
      case "^": stack.push(Math.pow(a, b)); break;
      default: throw new Error(`Unknown operator ${token.value}`);
    }
  }

  if (stack.length !== 1) throw new Error("Malformed expression");
  const result = stack[0];
  if (!Number.isFinite(result)) throw new Error("Result is not a finite number");
  return result;
}

export function formatResult(value: number): string {
  if (Number.isInteger(value) && Math.abs(value) < 1e15) return String(value);
  const rounded = Number(value.toPrecision(12));
  if (Math.abs(rounded) >= 1e10 || (Math.abs(rounded) < 1e-6 && rounded !== 0)) return rounded.toExponential(6);
  return String(rounded);
}
