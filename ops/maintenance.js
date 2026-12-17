// Deploy separately only after the matching Pages environment is provisioned.
export default {
  async scheduled(_, env) {
    const origin = env.ORIGIN;
    if (
      !["https://nevared.com", "https://v3.nevared.pages.dev"].includes(
        origin,
      ) ||
      !env.JOB_KEY
    )
      throw Error("Missing job settings");
    const response = await fetch(origin + "/api/maintenance", {
      method: "POST",
      redirect: "manual",
      headers: { Authorization: "Bearer " + env.JOB_KEY },
      body: "{}",
    });
    if (!response.ok || (await response.json()).errors?.length)
      throw Error("Review reconciliation in the NevaRed manager");
  },
};
