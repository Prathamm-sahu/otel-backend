import { ExecutionResult, DataType, Frame } from '../../../types';

export const getExecutionResult = (
  nodeId: string,
  type: DataType,
  framesCount: number,
  modifyLabel: boolean = false,
) =>
  ({
    nodeId,
    type,
    frames: Array(framesCount)
      .fill(0)
      .map(
        (_, i) =>
          ({
            nodeId,
            name: nodeId,
            type,
            labels: {
              label1: modifyLabel ? `1${nodeId}${i}` : `1${i}`,
              label2: modifyLabel ? `2${nodeId}${i}` : `2${i}`,
              label3: modifyLabel ? `3${nodeId}${i}` : `3${i}`,
            },
            values: type === 'number' ? [1 + i] : [1 + i, 2 + i, 3 + i, 4 + i],
            timestamps:
              (type === 'series' && [
                1000000000001 + i,
                1000000000002 + i,
                1000000000003 + i,
                1000000000004 + 1,
              ]) ||
              undefined,
            metadata: {
              metric: 'Metric1',
              values: [],
            },
          } as Frame),
      ),
  } as ExecutionResult);
