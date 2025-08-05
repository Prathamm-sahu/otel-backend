import moment from 'moment';
import { queryData as queryCW } from '../query/cloudwtach';
import { queryData as queryKM } from '../query/kloudMate';
import {
  CWQuery,
  ExecutionResult,
  KMQuery,
  Query,
  Stage,
  StageTypes,
} from '../types';
import { ALARM_QUERY_SOURCES } from '../query/constants';

export default class QueryClass implements Stage {
  nodeId: string;

  type: StageTypes = 'query';

  config: Query;

  dependencies: string[] = [];

  constructor(step: Query) {
    this.nodeId = step.nodeId;
    this.config = step;
  }

  // eslint-disable-next-line class-methods-use-this
  validate() {
    const prefix = `${this.type}[${this.nodeId}]`;
    if (!this.config.datasourceId) {
      throw new Error(`${prefix} - source is required`);
    }
    // TODO - validate datasourceId from db
    if (!this.config.time_range.from || !this.config.time_range.to) {
      throw new Error(`${prefix} - time range is required`);
    }

    return { success: true };
  }

  getQueryId() {
    return `query_${this.nodeId}`;
  }

  async getData() {
    const { config } = this;
    // TODO - validate source type from DB. For now we have 2 sources - cloudwatch and kloudmate
    if (config.datasourceId === ALARM_QUERY_SOURCES.KLOUDMATE) {
      return await queryKM(config as KMQuery);
    } else  {
      return await queryCW(config as CWQuery);
    }
  }

  async evaluate(): Promise<ExecutionResult> {
    const output = await this.getData();
    return {
      nodeId: this.nodeId,
      type: this.config.responseType || 'series',
      frames: output,
    };
  }

  constructDependencies(): string[] {
    this.dependencies = [];
    return this.dependencies;
  }
}
