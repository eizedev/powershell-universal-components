/**
 * Mounts a component again, as PSU does on a theme switch, and waits until the new one stands in the page. A step
 * before that would still reach the old component, or give the new one a prop that PSU's command never gave it.
 * @param {import("@playwright/test").Locator} component its outer element
 * @param {() => Promise<unknown>} mount starts the mount in the page
 */
export async function remounted(component, mount) {
    const old = await component.elementHandle();
    await mount();
    await old.evaluate(async (el) => { while (el.isConnected) await new Promise((done) => setTimeout(done, 10)); });
    await old.dispose();
    await component.waitFor({ state: "attached" });
}
