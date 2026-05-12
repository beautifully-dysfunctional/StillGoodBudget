import { describe, test, expect } from "bun:test";
import { api, authenticatedApi, signUpTestUser, expectStatus } from "./helpers";

describe("API Integration Tests", () => {
  let authToken: string;
  let incomeSourceId: string;
  let billId: string;
  let cycleId: string;
  let expenseId: string;

  // Authentication
  test("Sign up test user", async () => {
    const { token, user } = await signUpTestUser();
    authToken = token;
    expect(authToken).toBeDefined();
    expect(user.id).toBeDefined();
  });

  // Profile Tests
  test("Get user profile", async () => {
    const res = await authenticatedApi("/api/profile", authToken);
    await expectStatus(res, 200);
    const data = await res.json();
    expect(data.id).toBeDefined();
    expect(data.email).toBeDefined();
  });

  test("Update user profile", async () => {
    const res = await authenticatedApi("/api/profile", authToken, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        timezone: "America/New_York",
        onboarding_complete: true,
      }),
    });
    await expectStatus(res, 200);
    const data = await res.json();
    expect(data.timezone).toBe("America/New_York");
  });

  test("Get profile without auth", async () => {
    const res = await api("/api/profile");
    await expectStatus(res, 401);
  });

  // Income Sources Tests
  test("Get income sources (empty list)", async () => {
    const res = await authenticatedApi("/api/income-sources", authToken);
    await expectStatus(res, 200);
    const data = await res.json();
    expect(Array.isArray(data.income_sources)).toBe(true);
  });

  test("Create income source", async () => {
    const res = await authenticatedApi("/api/income-sources", authToken, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Main Salary",
        amount: 3000,
        frequency: "biweekly",
        next_pay_date: "2026-05-15",
        source_type: "paycheck",
      }),
    });
    await expectStatus(res, 201);
    const data = await res.json();
    incomeSourceId = data.id;
    expect(data.name).toBe("Main Salary");
  });

  test("Create income source without required field", async () => {
    const res = await authenticatedApi("/api/income-sources", authToken, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Freelance",
        amount: 500,
      }),
    });
    await expectStatus(res, 400);
  });

  test("Update income source", async () => {
    const res = await authenticatedApi(`/api/income-sources/${incomeSourceId}`, authToken, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Updated Salary", amount: 3200 }),
    });
    await expectStatus(res, 200);
    const data = await res.json();
    expect(data.name).toBe("Updated Salary");
  });

  test("Update non-existent income source", async () => {
    const fakeId = "00000000-0000-0000-0000-000000000000";
    const res = await authenticatedApi(`/api/income-sources/${fakeId}`, authToken, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Test" }),
    });
    await expectStatus(res, 404);
  });

  test("Delete income source", async () => {
    const res = await authenticatedApi(`/api/income-sources/${incomeSourceId}`, authToken, {
      method: "DELETE",
    });
    await expectStatus(res, 200);
  });

  test("Delete non-existent income source", async () => {
    const fakeId = "00000000-0000-0000-0000-000000000000";
    const res = await authenticatedApi(`/api/income-sources/${fakeId}`, authToken, {
      method: "DELETE",
    });
    await expectStatus(res, 404);
  });

  // Budget Tests
  test("Get budget", async () => {
    const res = await authenticatedApi("/api/budget", authToken);
    await expectStatus(res, 200);
    const data = await res.json();
    expect(data.id).toBeDefined();
  });

  test("Update budget", async () => {
    const res = await authenticatedApi("/api/budget", authToken, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        food_budget: 500,
        gas_budget: 200,
        spending_buffer: 100,
        savings_goal: 300,
      }),
    });
    await expectStatus(res, 200);
  });

  // Bills Tests
  test("Get bills (empty list)", async () => {
    const res = await authenticatedApi("/api/bills", authToken);
    await expectStatus(res, 200);
    const data = await res.json();
    expect(Array.isArray(data.bills)).toBe(true);
  });

  test("Create bill", async () => {
    const res = await authenticatedApi("/api/bills", authToken, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Electric Bill",
        amount: 150,
        due_day: 15,
      }),
    });
    await expectStatus(res, 201);
    const data = await res.json();
    billId = data.id;
    expect(data.name).toBe("Electric Bill");
  });

  test("Create bill without required field", async () => {
    const res = await authenticatedApi("/api/bills", authToken, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Internet" }),
    });
    await expectStatus(res, 400);
  });

  test("Update bill", async () => {
    const res = await authenticatedApi(`/api/bills/${billId}`, authToken, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Updated Electric Bill",
        is_paid: true,
      }),
    });
    await expectStatus(res, 200);
  });

  test("Update non-existent bill", async () => {
    const fakeId = "00000000-0000-0000-0000-000000000000";
    const res = await authenticatedApi(`/api/bills/${fakeId}`, authToken, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Test" }),
    });
    await expectStatus(res, 404);
  });

  test("Delete bill", async () => {
    const res = await authenticatedApi(`/api/bills/${billId}`, authToken, {
      method: "DELETE",
    });
    await expectStatus(res, 200);
  });

  test("Delete non-existent bill", async () => {
    const fakeId = "00000000-0000-0000-0000-000000000000";
    const res = await authenticatedApi(`/api/bills/${fakeId}`, authToken, {
      method: "DELETE",
    });
    await expectStatus(res, 404);
  });

  // Paycheck Cycles Tests
  test("Create paycheck cycle", async () => {
    const res = await authenticatedApi("/api/paycheck-cycles", authToken, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        start_date: "2026-05-01",
        end_date: "2026-05-15",
        income_amount: 2000,
        safe_to_spend_start: 1500,
        safe_to_spend_current: 1500,
      }),
    });
    await expectStatus(res, 201);
    const data = await res.json();
    cycleId = data.id;
    expect(data.start_date).toBeDefined();
  });

  test("Get current paycheck cycle", async () => {
    const res = await authenticatedApi("/api/paycheck-cycles/current", authToken);
    await expectStatus(res, 200);
    const data = await res.json();
    expect(data.id).toBeDefined();
    expect(data.start_date).toBeDefined();
  });

  test("Update paycheck cycle", async () => {
    const res = await authenticatedApi(`/api/paycheck-cycles/${cycleId}`, authToken, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        pocket_amount: 200,
        savings_contributed: 100,
      }),
    });
    await expectStatus(res, 200);
  });

  test("Update non-existent paycheck cycle", async () => {
    const fakeId = "00000000-0000-0000-0000-000000000000";
    const res = await authenticatedApi(`/api/paycheck-cycles/${fakeId}`, authToken, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pocket_amount: 100 }),
    });
    await expectStatus(res, 404);
  });

  test("Recalculate paycheck cycle", async () => {
    const res = await authenticatedApi(`/api/paycheck-cycles/${cycleId}/recalculate`, authToken, {
      method: "POST",
    });
    await expectStatus(res, 200);
    const data = await res.json();
    expect(data.safe_to_spend_current).toBeDefined();
  });

  test("Recalculate non-existent paycheck cycle", async () => {
    const fakeId = "00000000-0000-0000-0000-000000000000";
    const res = await authenticatedApi(`/api/paycheck-cycles/${fakeId}/recalculate`, authToken, {
      method: "POST",
    });
    await expectStatus(res, 404);
  });

  // Expenses Tests
  test("Get expenses (empty list)", async () => {
    const res = await authenticatedApi("/api/expenses", authToken);
    await expectStatus(res, 200);
    const data = await res.json();
    expect(Array.isArray(data.expenses)).toBe(true);
  });

  test("Create expense", async () => {
    const res = await authenticatedApi("/api/expenses", authToken, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        amount: 50,
        note: "Groceries",
        paycheck_cycle_id: cycleId,
      }),
    });
    await expectStatus(res, 201);
    const data = await res.json();
    expenseId = data.id;
    expect(data.paycheck_cycle_id).toBe(cycleId);
  });

  test("Create expense without required field", async () => {
    const res = await authenticatedApi("/api/expenses", authToken, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        amount: 25,
      }),
    });
    await expectStatus(res, 400);
  });

  test("Get expenses with cycle filter", async () => {
    const res = await authenticatedApi(`/api/expenses?cycle_id=${cycleId}`, authToken);
    await expectStatus(res, 200);
    const data = await res.json();
    expect(Array.isArray(data.expenses)).toBe(true);
  });

  test("Delete expense", async () => {
    const res = await authenticatedApi(`/api/expenses/${expenseId}`, authToken, {
      method: "DELETE",
    });
    await expectStatus(res, 200);
  });

  test("Delete non-existent expense", async () => {
    const fakeId = "00000000-0000-0000-0000-000000000000";
    const res = await authenticatedApi(`/api/expenses/${fakeId}`, authToken, {
      method: "DELETE",
    });
    await expectStatus(res, 404);
  });

  // Savings Tests
  test("Get savings history", async () => {
    const res = await authenticatedApi("/api/savings", authToken);
    await expectStatus(res, 200);
    const data = await res.json();
    expect(data.savings_history).toBeDefined();
    expect(typeof data.total_saved).toBe("number");
  });

  test("Create savings record", async () => {
    const res = await authenticatedApi("/api/savings", authToken, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        cycle_id: cycleId,
        amount_saved: 100,
        date: "2026-05-10",
      }),
    });
    await expectStatus(res, 201);
    const data = await res.json();
    expect(data.amount_saved).toBeDefined();
  });

  test("Create savings record without required field", async () => {
    const res = await authenticatedApi("/api/savings", authToken, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        amount_saved: 50,
      }),
    });
    await expectStatus(res, 400);
  });

  // Home Dashboard Test
  test("Get home dashboard", async () => {
    const res = await authenticatedApi("/api/home", authToken);
    await expectStatus(res, 200);
    const data = await res.json();
    expect(data.profile).toBeDefined();
    expect(data.bills).toBeDefined();
    expect(data.upcoming_bills).toBeDefined();
    expect(data.expenses).toBeDefined();
  });

  // Additional auth error tests
  test("Get income sources without auth", async () => {
    const res = await api("/api/income-sources");
    await expectStatus(res, 401);
  });

  test("Get budget without auth", async () => {
    const res = await api("/api/budget");
    await expectStatus(res, 401);
  });

  test("Get bills without auth", async () => {
    const res = await api("/api/bills");
    await expectStatus(res, 401);
  });

  test("Get home without auth", async () => {
    const res = await api("/api/home");
    await expectStatus(res, 401);
  });
});
