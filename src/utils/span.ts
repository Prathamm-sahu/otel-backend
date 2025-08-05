import { getTableColumns, TABLES } from '@km/common';

const traceTable: any = getTableColumns(TABLES.TRACES);

function formatLinks(span) {
  const linkTraceId = span[traceTable.linkTraceId];
  const linkSpanId = span[traceTable.linkSpanId];
  const linkTraceState = span[traceTable.linkTraceState];
  const linkAttributes = span[traceTable.linkAttributes];

  const links = [];
  for (let i = 0; i < linkTraceId.length; i++) {
    links.push({
      traceId: linkTraceId[i],
      spanId: linkSpanId[i],
      traceState: linkTraceState[i],
      attributes: linkAttributes[i],
    });
  }
  delete span[traceTable.linkTraceId];
  delete span[traceTable.linkSpanId];
  delete span[traceTable.linkTraceState];
  delete span[traceTable.linkAttributes];
  return links;
}

function formatEvents(span) {
  const eventName = span[traceTable.eventName];
  const eventTime = span[traceTable.eventTime];
  const eventAttributes = span[traceTable.eventAttributes];

  const events = [];
  for (let i = 0; i < eventName.length; i++) {
    events.push({
      name: eventName[i],
      timestamp: eventTime[i],
      attributes: eventAttributes[i],
    });
  }
  delete span[traceTable.eventName];
  delete span[traceTable.eventTime];
  delete span[traceTable.eventAttributes];
  return events;
}

export function formatSpan(span) {
  const stringAttributes = span.stringAttributes;
  const numberAttributes = span.numberAttributes;
  const boolAttributes = span.boolAttributes;
  delete span.stringAttributes;
  delete span.numberAttributes;
  delete span.boolAttributes;
  delete span.total_count;

  const events = formatEvents(span);
  const links = formatLinks(span);

  return {
    ...span,
    events,
    links,
    attributes: {
      ...stringAttributes,
      ...numberAttributes,
      ...boolAttributes,
    },
  };
}
