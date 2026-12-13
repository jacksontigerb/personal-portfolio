// Cloudflare deploy settings for jacksontigerbrocklebank.com.
// Static files only: deploy with `cf deploy <folder>` from a clean export of the repo.
export default {
  worker: {
    name: "portfolio",
    compatibilityDate: "2026-12-13",
    assets: {
      htmlHandling: "auto-trailing-slash",
      notFoundHandling: "404-page",
    },
    domains: ["jacksontigerbrocklebank.com", "www.jacksontigerbrocklebank.com"],
  },
};
