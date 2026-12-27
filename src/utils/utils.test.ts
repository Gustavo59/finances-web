import { AxiosError, type AxiosResponse } from "axios";
import dayjs from "dayjs";
import "dayjs/locale/pt-br";
import * as fc from "fast-check";
import { describe, expect, test } from "vitest";
import { errorText } from "../api/errors";
import type { Allocation, Recurrence } from "../api/types";
import { allocationFor, recoveryText } from "./budgets";
import { pickRandomAccountColor } from "./colors";
import { csvText } from "./csv";
import { formatCurrency } from "./currency";
import { monthlyShare } from "./recurrence";
import { matchesSearch, normalize } from "./text";

// As main.tsx does.
dayjs.locale("pt-br");

describe("CSV for Excel in Portuguese", () => {
  test("columns by ; and what has one inside in quotes", () => {
    expect(csvText(["Nota", "Valor"], [["Pão; leite", "-10,50"]])).toBe(
      'Nota;Valor\r\n"Pão; leite";-10,50',
    );
    expect(csvText(["a"], [['diz "oi"']])).toBe('a\r\n"diz ""oi"""');
  });

  test("a shop named like a formula is shown, not run", () => {
    expect(csvText(["a"], [["=HYPERLINK(1)"], ["+55"], ["-5"], ["-abc"]])).toBe(
      "a\r\n'=HYPERLINK(1)\r\n'+55\r\n-5\r\n'-abc",
    );
  });

  test("whatever the text, each row stays one row", async () => {
    // Undoes the quoting the way a spreadsheet does.
    const cells = (csv: string) =>
      [...`${csv};`.matchAll(/(?:"((?:[^"]|"")*)"|([^;"\r\n]*))(;|\r\n)/g)].length;
    await fc.assert(
      fc.property(fc.array(fc.string(), { minLength: 1, maxLength: 5 }), (row) => {
        expect(cells(csvText(row, []))).toBe(row.length);
      }),
    );
  });
});

describe("search", () => {
  test("accents, case and the order of the words don't matter", () => {
    expect(matchesSearch("Pão de Açúcar", "acucar PAO")).toBe(true);
    expect(matchesSearch("Pão de Açúcar", "pao mercado")).toBe(false);
  });

  test("a text is always found by itself", async () => {
    await fc.assert(fc.property(fc.string(), (text) => matchesSearch(text, text)));
    await fc.assert(
      fc.property(fc.string(), (text) => normalize(normalize(text)) === normalize(text)),
    );
  });
});

describe("budgets", () => {
  const from = (start_month: string, amount: string, account_id = "a") =>
    ({ start_month, amount, account_id }) as Allocation;

  test("the latest amount started by the month is the one that counts", () => {
    const rows = [
      from("2027-03-01", "300"),
      from("2027-01-01", "100"),
      from("2027-02-01", "9", "b"),
    ];
    expect(allocationFor(rows, "a", "2026-12-01")).toBe(0);
    expect(allocationFor(rows, "a", "2027-02-01")).toBe(100);
    expect(allocationFor(rows, "a", "2027-03-01")).toBe(300);
  });

  test("when a debt is paid off", () => {
    expect(recoveryText({ status: "positive", month: null })).toBe("—");
    expect(recoveryText({ status: "never", month: null })).toBe("sem previsão");
    expect(recoveryText({ status: "recovers", month: "2027-02" })).toMatch(/^fev\/27$/i);
  });

  test("a yearly bill costs a twelfth of it a month", () => {
    expect(monthlyShare({ amount: "100.00", interval_months: 12 } as Recurrence)).toBe(8.33);
    expect(monthlyShare({ amount: "59.90", interval_months: 1 } as Recurrence)).toBe(59.9);
  });
});

test("two accounts never get the same color by default", async () => {
  await fc.assert(
    fc.property(fc.integer({ min: 0, max: 20 }), (n) => {
      const used: string[] = [];
      for (let i = 0; i < n; i++) used.push(pickRandomAccountColor(used));
      expect(new Set(used).size).toBe(n);
      expect(used.every((c) => /^#[0-9a-f]{6}$/.test(c))).toBe(true);
    }),
  );
});

test("each currency with its own cents", () => {
  const plain = (text: string) => text.replace(/\s/g, " ");
  expect(plain(formatCurrency("1234.5"))).toBe("R$ 1.234,50");
  expect(plain(formatCurrency(13000, "JPY"))).toMatch(/13\.000$/);
});

describe("what an error says", () => {
  const refused = (data: unknown, status = 422) =>
    new AxiosError("x", "ERR", undefined, undefined, { data, status } as AxiosResponse);

  test("the API's own words when it sent some", () => {
    expect(errorText(refused({ detail: "Já existe" }))).toBe("Já existe");
    expect(errorText(refused({ detail: [{ msg: "um" }, { msg: "dois" }] }))).toBe("um; dois");
    expect(errorText(refused("<html>", 502))).toBe("Erro na API (502).");
  });

  test("without an answer, that there was none", () => {
    expect(errorText(new AxiosError("Network Error"))).toMatch(/não respondeu/);
    expect(errorText(new Error("outro"))).toBe("outro");
  });
});
