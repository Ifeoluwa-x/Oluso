export const practiceApps = ["salon-v1.oluso.test", "shop-v2.oluso.test", "clinic-v3.oluso.test"];

export function demoAccounts(hostname: string) {
  if (!hostname.endsWith(".oluso.test")) return null;
  const app = hostname.replace(/\.oluso\.test$/, "");
  return {
    a: { email: `user-a@${app}.example.com`, password: `Test-A-${app}-pass` },
    b: { email: `user-b@${app}.example.com`, password: `Test-B-${app}-pass` }
  };
}
