import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { inrExact } from "./config.ts";
import { readQuote } from "./razorpay.ts";

describe("scholarship razorpay price", () => {
  it("formats the test total with paise and a whole rupee without them", () => {
    assert.equal(inrExact(1), "₹1");
    assert.equal(inrExact(0.18), "₹0.18");
    assert.equal(inrExact(1.18), "₹1.18");
    assert.equal(inrExact(6000), "₹6,000");
    assert.equal(inrExact(7080), "₹7,080");
  });

  it("reads the backend quote and ignores a body with no amount", () => {
    const quote = readQuote({
      base_inr: 1,
      gst_inr: 0.18,
      total_inr: 1.18,
      gst_rate: 0.18,
      amount: 118,
      currency: "INR",
      paid: false,
      gateway_order_id: null,
      lead: { name: "Asha Rao", email: "asha@example.com", phone: "+919876543210", city: "Pune", role: "Engineer", experience: "3 years" },
    });
    assert.equal(quote?.price.amount, 118);
    assert.equal(quote?.price.total, 1.18);
    assert.equal(quote?.lead?.email, "asha@example.com");
    assert.equal(readQuote({ currency: "INR" }), null);
    assert.equal(readQuote({ base_inr: 6000, gst_inr: 1080, total_inr: 7080, gst_rate: 0.18, amount: 708000, currency: "INR" })?.price.base, 6000);
  });
});
