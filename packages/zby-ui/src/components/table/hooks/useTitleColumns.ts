import * as React from 'react'
import type { AnyObject } from 'antd/es/_util/type'

import type {
  ColumnGroupType,
  ColumnsType,
  ColumnTitleProps,
  ColumnType,
  TransformColumns,
} from '../interface'
import { renderColumnTitle } from '../util'
import { EXPAND_COLUMN } from '../RcTableInner/constant'
import { INTERNAL_SUMMARY_TITLE } from '../RcTableInner/interface'
import { SELECTION_COLUMN } from './useSelection'

// Summary exposes business titles, without recreated sorter/filter/tooltip wrappers.
const captureSummaryTitle = <RecordType extends AnyObject>(
  columns: ColumnsType<RecordType>,
  columnTitleProps: ColumnTitleProps<RecordType>,
): ColumnsType<RecordType> => columns.map((column) => {
  if (column === SELECTION_COLUMN || column === EXPAND_COLUMN) return column
  return {
    ...column,
    [INTERNAL_SUMMARY_TITLE]: renderColumnTitle(column.title, columnTitleProps),
    ...('children' in column ? { children: captureSummaryTitle(column.children, columnTitleProps) } : {}),
  }
})

const fillTitle = <RecordType extends AnyObject = AnyObject>(
  columns: ColumnsType<RecordType>,
  columnTitleProps: ColumnTitleProps<RecordType>,
) => {
  const finalColumns = columns.map((column) => {
    const cloneColumn: ColumnGroupType<RecordType> | ColumnType<RecordType> = { ...column }
    cloneColumn.title = renderColumnTitle(column.title, columnTitleProps)
    if ('children' in cloneColumn) {
      cloneColumn.children = fillTitle<RecordType>(cloneColumn.children, columnTitleProps)
    }
    return cloneColumn
  })
  return finalColumns
}

const useTitleColumns = <RecordType extends AnyObject = AnyObject>(
  columnTitleProps: ColumnTitleProps<RecordType>,
  hasSummary = false,
) => {
  const filledColumns = React.useCallback<TransformColumns<RecordType>>(
    (columns) => fillTitle<RecordType>(columns, columnTitleProps),
    [columnTitleProps],
  )
  const summaryTitleColumns = React.useCallback<TransformColumns<RecordType>>(
    (columns) => hasSummary ? captureSummaryTitle(columns, columnTitleProps) : columns,
    [columnTitleProps, hasSummary],
  )
  return [filledColumns, summaryTitleColumns] as const
}

export default useTitleColumns
