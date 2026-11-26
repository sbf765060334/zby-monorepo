import * as React from 'react';
import { toArray } from '@rc-component/util';
import { INTERNAL_COLUMN_RESIZE_FILLER, INTERNAL_SUMMARY_PLACEHOLDER } from '../interface';
import SummaryCell, { type SummaryCellProps } from './Cell';
import SummaryContext from './SummaryContext';

export interface FooterRowProps {
  className?: string;
  style?: React.CSSProperties;
  onClick?: React.MouseEventHandler<HTMLTableRowElement>;
}

const FooterRow: React.FC<React.PropsWithChildren<FooterRowProps>> = props => {
  const { children, ...restProps } = props;
  const { flattenColumns } = React.useContext(SummaryContext);
  const spacerIndexes = flattenColumns?.flatMap((column, index) =>
    column[INTERNAL_COLUMN_RESIZE_FILLER] || column[INTERNAL_SUMMARY_PLACEHOLDER] ? [index] : [],
  ) ?? [];
  if (!spacerIndexes.length) return <tr {...restProps}>{children}</tr>;

  const cells = toArray(children);
  const summaryCells = cells.filter(
    (cell): cell is React.ReactElement<SummaryCellProps> => React.isValidElement<SummaryCellProps>(cell) && cell.type === SummaryCell,
  );
  // Opaque components and native cells may already manage spans. Preserve legacy rows unchanged.
  if (summaryCells.length !== cells.length) return <tr {...restProps}>{children}</tr>;
  const beforeCells = new Map<React.ReactNode, React.ReactNode[]>();
  const trailing: React.ReactNode[] = [];
  // Keep physical indices intact. Only fill internal slots not covered by a caller's cell/span.
  spacerIndexes.forEach(index => {
    if (summaryCells.some(({ props: cell }) => cell.index <= index && cell.index + (cell.colSpan ?? 1) > index)) return;
    const nextCell = summaryCells.find(cell => cell.props.index > index);
    const spacers = nextCell ? beforeCells.get(nextCell) ?? [] : trailing;
    spacers.push(<SummaryCell key={`summary-spacer-${index}`} index={index} />);
    if (nextCell) beforeCells.set(nextCell, spacers);
  });
  if (!beforeCells.size && !trailing.length) return <tr {...restProps}>{children}</tr>;

  // Inspect flattened leaves, but retain the original Fragment/array scopes when rendering.
  const withSpacers = (node: React.ReactNode): React.ReactNode => {
    if (Array.isArray(node)) return node.map(withSpacers);
    if (React.isValidElement<{ children?: React.ReactNode }>(node) && node.type === React.Fragment) {
      return React.cloneElement(node, undefined, withSpacers(node.props.children));
    }
    const spacers = beforeCells.get(node);
    return spacers ? [...spacers, node] : node;
  };
  return <tr {...restProps}>{withSpacers(children)}{trailing}</tr>;
};

export default FooterRow;
