import type { ReactNode } from 'react';
import { useMemo, useRef } from 'react';
import type { ColumnType, Key } from '../interface';
import { INTERNAL_COLUMN_RESIZE_FILLER, INTERNAL_SUMMARY_PLACEHOLDER, INTERNAL_SUMMARY_TITLE } from '../interface';
import { INTERNAL_COL_DEFINE } from '../utils/legacyUtil';

/** A display leaf. Pass index directly to Summary.Cell, including system-column positions. */
export interface TableSummaryDataColumn<RecordType = Record<string, unknown>> {
  readonly type: 'data';
  readonly key: Key;
  readonly index: number;
  readonly dataIndex?: ColumnType<RecordType>['dataIndex'];
  readonly title?: ReactNode;
  /** Last rendered layout snapshot; live dragging shares column widths without a callback per frame. */
  readonly width?: ColumnType<RecordType>['width'];
  readonly align?: ColumnType<RecordType>['align'];
  readonly fixed?: ColumnType<RecordType>['fixed'];
}

export interface TableSummarySystemColumn {
  readonly type: 'selection' | 'expand';
  readonly key: Key;
  readonly index: number;
  readonly width?: number | string;
  readonly align?: ColumnType<unknown>['align'];
  readonly fixed?: ColumnType<unknown>['fixed'];
}

export type TableSummaryColumn<RecordType = Record<string, unknown>> = TableSummaryDataColumn<RecordType> | TableSummarySystemColumn;

export interface TableSummaryContext<RecordType = Record<string, unknown>> {
  /** Visible data leaves and system columns in display order; internal spacers are omitted. */
  readonly columns: readonly TableSummaryColumn<RecordType>[];
  /** The same data descriptors as columns, without selection/expand columns. */
  readonly leafColumns: readonly TableSummaryDataColumn<RecordType>[];
}

/** Table transforms can change identity on data/selection updates without changing layout. */
export function useSummaryContext<RecordType>(flattenColumns: readonly ColumnType<RecordType>[]) {
  const next = useMemo(() => buildSummaryContext(flattenColumns), [flattenColumns]);
  const cache = useRef(next);
  const previous = cache.current.columns;
  if (previous.length !== next.columns.length || next.columns.some((column, index) => {
    const last = previous[index];
    return column.type !== last.type || column.key !== last.key || column.index !== last.index ||
      column.width !== last.width || column.fixed !== last.fixed || column.align !== last.align ||
      (column.type === 'data' && last.type === 'data' &&
        (!sameDataIndex(column.dataIndex, last.dataIndex) || column.title !== last.title));
  })) cache.current = next;
  return cache.current;
}

function sameDataIndex(left: unknown, right: unknown) {
  return Object.is(left, right) || (Array.isArray(left) && Array.isArray(right) &&
    left.length === right.length && left.every((part, index) => Object.is(part, right[index])));
}

export function buildSummaryContext<RecordType>(
  flattenColumns: readonly ColumnType<RecordType>[],
): TableSummaryContext<RecordType> {
  const columns: TableSummaryColumn<RecordType>[] = [];
  flattenColumns.forEach((column, index) => {
    if (column[INTERNAL_COLUMN_RESIZE_FILLER] || column[INTERNAL_SUMMARY_PLACEHOLDER]) return;
    const columnType = (column as ColumnType<RecordType> & {
      [INTERNAL_COL_DEFINE]?: { columnType?: string };
    })[INTERNAL_COL_DEFINE]?.columnType;
    const common = { key: column.key ?? index, index, width: column.width, align: column.align, fixed: column.fixed };
    if (columnType === 'SELECTION_COLUMN' || columnType === 'EXPAND_COLUMN') {
      columns.push({ ...common, type: columnType === 'SELECTION_COLUMN' ? 'selection' : 'expand' });
    } else {
      columns.push({ ...common, type: 'data', dataIndex: column.dataIndex,
        title: INTERNAL_SUMMARY_TITLE in column ? column[INTERNAL_SUMMARY_TITLE] : column.title });
    }
  });
  return {
    columns,
    leafColumns: columns.filter((column): column is TableSummaryDataColumn<RecordType> => column.type === 'data'),
  };
}
