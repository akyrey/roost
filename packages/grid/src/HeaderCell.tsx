import type { DragEvent, MouseEvent, PointerEvent } from "react";

import { place } from "./place";
import type { GridColumnBase, HeaderBadge, SortKey } from "./types";

/** The drag data type of a column header, so other drops (files, tabs) are ignored. */
const DRAG_TYPE = "application/x-roost-column";

type HeaderProps<C extends GridColumnBase> = {
  column: C;
  detail: string;
  badges: readonly HeaderBadge[];
  /** The display column. */
  index: number;
  /** `null` for a frozen column. */
  left: number | null;
  width: number;
  sort: SortKey[];
  onSort: ((column: string, additive: boolean) => void) | undefined;
  onResize: (event: PointerEvent<HTMLDivElement>, index: number) => void;
  onAutoSize: (index: number) => void;
  onMenu: (name: string, event: MouseEvent) => void;
  /** Another column's header was dropped on this one. */
  onDropColumn: (moved: string, target: string) => void;
};

export function HeaderCell<C extends GridColumnBase>(props: HeaderProps<C>) {
  const { column, detail, badges, index, left, width, sort, onSort } = props;
  const position = sort.findIndex((s) => s.column === column.name);
  const sorted = sort[position];
  const ariaSort = sorted ? (sorted.descending ? "descending" : "ascending") : "none";
  const at = place(left, width);
  const label = (
    <>
      {badges.map((badge) => (
        <span key={badge.text} className={`text-[9px] font-bold ${badge.className}`}>
          {badge.text}
        </span>
      ))}
      <span className="truncate font-semibold text-zinc-200">{column.name}</span>
      {sorted && (
        <span className="ml-auto text-sky-300" aria-hidden="true">
          {sorted.descending ? "▼" : "▲"}
          {sort.length > 1 ? position + 1 : ""}
        </span>
      )}
    </>
  );
  // Dragging starts from the name, so the resize handle never starts a move.
  const onDragStart = (e: DragEvent) => {
    e.dataTransfer.setData(DRAG_TYPE, column.name);
    e.dataTransfer.effectAllowed = "move";
  };
  const labelClass = "flex min-w-0 flex-1 items-center gap-1 px-2 text-left";
  return (
    <div
      role="columnheader"
      aria-label={column.name}
      aria-colindex={index + 2}
      aria-sort={onSort ? ariaSort : undefined}
      className={`${at.className} flex h-full items-center bg-zinc-800`}
      style={at.style}
      title={`${column.name}\n${detail}${onSort ? "\nClick to sort, shift-click to add" : ""}`}
      onContextMenu={(e) => {
        e.preventDefault();
        props.onMenu(column.name, e);
      }}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes(DRAG_TYPE)) e.preventDefault();
      }}
      onDrop={(e) => {
        const moved = e.dataTransfer.getData(DRAG_TYPE);
        if (!moved) return;
        e.preventDefault();
        props.onDropColumn(moved, column.name);
      }}
    >
      {onSort ? (
        <button
          type="button"
          draggable
          aria-label={`Sort by ${column.name}`}
          className={labelClass}
          onDragStart={onDragStart}
          onClick={(e) => {
            onSort(column.name, e.shiftKey);
          }}
        >
          {label}
        </button>
      ) : (
        <span draggable className={`${labelClass} cursor-default`} onDragStart={onDragStart}>
          {label}
        </span>
      )}
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label={`Resize ${column.name}`}
        className="h-full w-1.5 shrink-0 cursor-col-resize hover:bg-sky-600"
        onPointerDown={(e) => {
          props.onResize(e, index);
        }}
        onDoubleClick={() => {
          props.onAutoSize(index);
        }}
      />
    </div>
  );
}
