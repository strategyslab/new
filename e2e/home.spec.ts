import { test, expect } from "@playwright/test";

test("portada: patrimonio, secciones y rechazo de clave privada", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Wallet", exact: true })).toBeVisible();
  for (const s of ["Resumen", "Distribución", "Activos", "Exposición", "Hitos", "Wallets"]) {
    await expect(page.getByRole("button", { name: s })).toBeVisible();
  }
  await page.getByPlaceholder(/0x/).fill("0x" + "ab".repeat(32));
  await page.getByRole("button", { name: "Añadir wallet" }).click();
  await expect(page.getByText(/clave privada/)).toBeVisible();
});
