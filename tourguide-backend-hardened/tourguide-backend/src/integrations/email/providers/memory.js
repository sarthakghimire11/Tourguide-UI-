/** Test-only provider: captures messages in memory. Refuses to run in production. */
const sent = [];
const factory = () => {
  if (process.env.NODE_ENV === "production") throw new Error("memory email provider is not allowed in production");
  return {
    name: "memory",
    async send(msg) {
      if (factory.failNext) { factory.failNext = false; const e = new Error("simulated provider rejection"); e.status = 422; throw e; }
      sent.push({ ...msg, at: new Date() });
      return { id: `mem-${sent.length}` };
    },
  };
};
factory.sent = sent;
factory.failNext = false;
module.exports = factory;
