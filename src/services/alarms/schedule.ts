import { EvalResult } from './types';
import { State } from './enum';

// setEndsAt sets the ending timestamp of the alert.
// The internal Alertmanager will use this time to know when it should automatically resolve the alert
// in case it hasn't received additional alerts. Under regular operations the scheduler will continue to send the
// alert with an updated EndsAt, if the alert is resolved then a last alert is sent with EndsAt = last evaluation time.
function setEndsAt() {}

export const setNextState = (result: EvalResult) => {
  // Get current state from cache
  // update last evaluation time
  switch (result.state) {
    case State.Normal: {
      // If current state is not normal, set to normal and start and end time to evaluated time
      break;
    }
    case State.Alerting: {
      // if current state is alerting then setEndsAt();
      setEndsAt();
      // if current state is pending then check how long it has been pending and set alerting if for duration is up
      break;
    }
    case State.Error: {
      break;
    }
    case State.NoData: {
      break;
    }
    default:
      throw new Error('Unknown state');
  }
};

export const processEvalResult = (results: EvalResult[]) => {
  const processedResults = {};
  return results.map((result) => {
    // @ts-ignore
    processedResults[JSON.stringify(result.labels)] = result;
    return result;
  });
};
