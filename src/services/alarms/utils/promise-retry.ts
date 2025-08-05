const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// retry function takes a promise and retries it given number of times with a delay between each attempt.
export default async (fn: () => any, retries = 3, delay = 1000) => {
  let retry = 0;
  while (retry < retries) {
    try {
      return await fn();
    } catch (e) {
      // eslint-disable-next-line no-plusplus
      retry++;
      await sleep(delay);
    }
  }
  throw new Error('Failed to execute function');
};
