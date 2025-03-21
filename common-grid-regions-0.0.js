regions = {};

//
// Generic utilities
//

if (!Array.prototype.flatMap) {
    Array.prototype.flatMap = function (fn) {
        const result = [];
        this.forEach((value, index, array) => {
            result.push(...fn(value, index, array));
        });
        return result;
    };
}

regions.Interval = class Interval {
    /**
     * @param {number} start
     * @param {number} end
     */
    constructor(start, end) {
        this.start = start;
        this.end = end;
    }

    /**
     * @param {regions.IntervalLike} interval
     * @returns
     */
    static from(interval) {
        if (interval && typeof interval.start == "number" && typeof interval.end == "number") {
            return new regions.Interval(interval.start, interval.end);
        }
        if (interval && interval.length && interval.length == 2) {
            return new regions.Interval(interval[0], interval[1]);
        }
        if (typeof interval == null) {
            return null;
        }
        if (typeof interval == undefined) {
            return undefined;
        }
        throw new Error("Argument is not assignable to IntervalLike")
    }

    /**
     * Returns an empty interval.
     *
     * @returns {regions.Interval}
     */
    static get Empty() {
        return new regions.Interval(null, null);
    }

    /**
     * Returns whether this interval is empty.
     *
     * @returns {boolean} Whether this interval is empty.
     */
    isEmpty() {
        return typeof this.start !== "number" || typeof this.end !== "number";
    }

    /**
     * Returns whether this interval is reversed.
     *
     * @returns {boolean} Whether this interval is reversed.
     */
    isReversed() {
        return !this.isEmpty() && this.start > this.end;
    }


    /**
     * Returns the start or end, whichever is smaller.
     * Returns null for empty intervals.
     *
     * @returns {number | null}
     */
    get lowerBound() {
        return this.isEmpty() ? null : Math.min(this.start, this.end);
    }

    /**
     * Returns the start or end, whichever is smaller.
     * Returns null for empty intervals.
     *
     * @returns {number | null}
     */
    get upperBound() {
        return this.isEmpty() ? null : Math.max(this.start, this.end);
    }

    /**
     * Returns the number integers inside this interval.
     */
    get length() {
        return this.isEmpty() ? 0 : this.upperBound - this.lowerBound + 1;
    }

    /**
     * Returns whether the other interval is equal to or a subset of this interval.
     * Returns false if this interval and/or the other interval are empty.
     *
     * @param {regions.Interval} other
     * @returns {boolean}
     */
    contains(other) {
        return !this.isEmpty() && !other.isEmpty() &&
            this.lowerBound <= other.lowerBound &&
            this.upperBound >= other.upperBound;
    }

    /**
     * Returns a new interval with reversed order.
     *
     * @returns {regions.Interval} The reversed interval.
     */
    reverseOrder() {
        return new regions.Interval(this.end, this.start);
    }

    /**
     * Returns a new interval that is guaranteed to have start <= end.
     *
     * @returns {regions.Interval}.
     */
    normalOrder() {
        return new regions.Interval(this.lowerBound, this.upperBound);
    }

    /**
     * @param {regions.Interval} selection
     * @param {boolean} relative
     * @returns {regions.Interval}
     */
    subInterval(selection, relative) {
        if (this.isEmpty() || selection.isEmpty()) {
            return regions.Interval.Empty;
        }

        // TODO: Not fully correct (has problems with non-intersecting intervals)
        if (relative) {
            return new regions.Interval(
                Math.min(this.upperBound, Math.max(this.lowerBound, selection.lowerBound + this.lowerBound)),
                Math.min(this.upperBound, Math.max(this.lowerBound, selection.upperBound + this.lowerBound)),
            );
        } else {
            return new regions.Interval(
                Math.min(this.upperBound, Math.max(this.lowerBound, selection.lowerBound)),
                Math.min(this.upperBound, Math.max(this.lowerBound, selection.upperBound)),
            );
        }
    }


    /**
     * Callback for iterating over an interval.
     *
     * @callback intervalForEachCallback
     * @param {number} index
     */


    /**
     * Callback for iterating over an interval.
     *
     * @callback intervalMapCallback
     * @template [T=unknown]
     * @param {number} index
     * @returns {T}
     */

    /**
     * Callback for iterating over an interval.
     *
     * @callback intervalFlatMapCallback
     * @template [T=unknown]
     * @param {number} index
     * @returns {T[]}
     */


    /**
     * Iterates over all integers in this interval.
     *
     * @param {intervalForEachCallback} fn
     */
    forEach(fn) {
        if (!this.isEmpty()) {
            if (this.isReversed()) {
                for (let i = this.start; i >= this.end; i--) {
                    fn(i);
                }
            } else {
                for (let i = this.start; i <= this.end; i++) {
                    fn(i);
                }
            }
        }
    }

    /**
     * Iterates over all integers in this interval.
     *
     * @template [T=unknown]
     * @param {intervalMapCallback<T>} fn
     * @returns {T[]}
     */
    map(fn) {
        let result = [];
        if (!this.isEmpty()) {
            if (this.isReversed()) {
                for (let i = this.start; i >= this.end; i--) {
                    result.push(fn(i));
                }
            } else {
                for (let i = this.start; i <= this.end; i++) {
                    result.push(fn(i));
                }
            }
        }
        return result;
    }

    /**
     * Iterates over all integers in this interval.
     *
     * @template [T=unknown]
     * @param {intervalFlatMapCallback<T>} fn
     * @returns {T[]}
     */
    flatMap(fn) {
        let result = [];
        if (!this.isEmpty()) {
            if (this.isReversed()) {
                for (let i = this.start; i >= this.end; i--) {
                    result.push(...fn(i));
                }
            } else {
                for (let i = this.start; i <= this.end; i++) {
                    result.push(...fn(i));
                }
            }
        }
        return result;
    }

    /**
     * @returns {string}
     * @override
     */
    toString() {
        return this.isEmpty() ? "[]" : "[" + this.start + "," + this.end + "]";
    }
};

regions.Region = class Region {
    /**
     * @returns {boolean}
     */
    isEmpty() {
        return true;
    }

    /**
     * @returns {number}
     */
    get length() {
        return 0;
    }
};

/**
 * A rectangular region of the grid.
 */
regions.Rect = class Rect extends regions.Region {
    /**
     * @param {regions.Interval|number[]} rows
     * @param {regions.Interval|number[]} columns
     */
    constructor(rows, columns) {
        super();
        this.rows = regions.Interval.from(rows);
        this.columns = regions.Interval.from(columns);
    }

    /**
     * @returns {boolean}
     * @override
     */
    isEmpty() {
        return this.rows.isEmpty() || this.columns.isEmpty();
    }

    /**
     * @returns {number}
     * @override
     */
    get length() {
        return this.rows.length * this.columns.length;
    }

    /**
     *
     * @param {regions.Region} selection
     * @param {boolean} relative
     * @returns {regions.Region}
     */
    subRegion(selection, relative) {
        return new regions.Rect(
            this.rows.subInterval(selection.rows, relative),
            this.columns.subInterval(selection.columns, relative)
        );
    }

    /**
     * @param {regionForEachCallback} fn Invoked for each individual cell.
     * @param {boolean|undefined|null} columnFirst Whether to traverse column-first instead of row-first.
     */
    forEachCell(fn, columnFirst) {
        if (columnFirst) {
            this.columns.forEach(row => {
                this.rows.forEach(column => {
                    fn(row, column);
                });
            });
        } else {
            this.rows.forEach(row => {
                this.columns.forEach(column => {
                    fn(row, column);
                });
            });
        }
    }

    /**
     * @template [T=unknown]
     * @param {regionMapCallback<T>} fn Invoked for each individual cell.
     * @param {boolean|undefined|null} columnFirst Whether to traverse column-first instead of row-first.
     * @returns {T[]}
     */
    map(fn, columnFirst) {
        if (columnFirst) {
            return this.columns.flatMap(row => {
                return this.rows.map(column => {
                    return fn(row, column);
                });
            });
        } else {
            return this.rows.flatMap(row => {
                return this.columns.map(column => {
                    return fn(row, column);
                });
            });
        }
    }

    /**
     * @template [T=unknown]
     * @param {regionFlatMapCallback<T>} fn Invoked for each individual cell.
     * @param {boolean|undefined|null} columnFirst Whether to traverse column-first instead of row-first.
     * @returns {T[]}
     */
    flatMap(fn, columnFirst) {
        if (columnFirst) {
            return this.columns.flatMap(row => {
                return this.rows.flatMap(column => {
                    return fn(row, column);
                });
            });
        } else {
            return this.rows.flatMap(row => {
                return this.columns.flatMap(column => {
                    return fn(row, column);
                });
            });
        }
    }

    /**
     * @returns {string}
     * @override
     */
    toString() {
        return this.isEmpty() ? "Rect[:]" : "Rect[" + this.rows + ":" + this.columns + "]";
    }

    /**
     * @returns {regions.IterationOrderWithBaseRegion}
     */
    buildLayout() {
        return new regions.IterationOrderWithBaseRegion(this);
    }
};

regions.Layout = class Layout {
    /**
     * @param {regions.Rect} baseRegion
     * @returns {regions.Rect[]}
     * @abstract
     */
    transform(_baseRegion) {
        throw new Error("Not implemented");
    }
};

regions.Layout.Default = class Default extends regions.Layout {
    /**
     * @param {regions.Rect} baseRegion
     * @returns {regions.Rect[]}
     * @override
     */
    transform(baseRegion) {
        return [baseRegion];
    }
};

regions.Layout.Composite = class Composite extends regions.Layout {
    /**
     * @param {regions.Layout[]} layouts
     */
    constructor(layouts) {
        super();
        this.layouts = layouts;
    }

    /**
     * @param {regions.Rect} baseRegion
     * @returns {regions.Rect[]}
     * @override
     */
    transform(baseRegion) {
        return this.layouts.reduce((acc, layout) => {
            return acc.flatMap(region => {
                return layout.transform(region);
            });
        }, [baseRegion]);
    }
};

regions.Layout.Rows = class Rows extends regions.Layout {
    /**
     * @param {regions.Rect} baseRegion
     * @returns {regions.Rect[]}
     * @override
     */
    transform(baseRegion) {
        return baseRegion.rows.map(row => {
            return baseRegion.subRegion(
                new regions.Rect(new regions.Interval(row, row), baseRegion.columns),
                false
            );
        });
    }
};


regions.Layout.Columns = class Columns extends regions.Layout {
    /**
     * @param {regions.Rect} baseRegion
     * @returns {regions.Rect[]}
     * @override
     */
    transform(baseRegion) {
        return baseRegion.columns.map(column => {
            return baseRegion.subRegion(
                new regions.Rect(baseRegion.rows, new regions.Interval(column, column)),
                false
            );
        });
    }
};


regions.Layout.Sections = class Sections extends regions.Layout {
    /**
     * @param {number} numRowSections
     * @param {number} numColumnSections
     * @param {regions.IterationOrder} order
     */
    constructor(numRowSections, numColumnSections, order) {
        super();
        this.numRowSections = Math.max(numRowSections, 1);
        this.numColumnSections = Math.max(numColumnSections, 1);
        this.order = order;
    }

    /**
     * @param {regions.Rect} baseRegion
     * @returns {regions.Rect[]}
     */
    transform(baseRegion) {
        let subRegions = [];
        let rect = new regions.Rect(
            [0, this.numRowSections - 1],
            [0, this.numColumnSections - 1]
        );

        this.order.forEachCell(rect, (row, column) => {
            const relativeSubRect = new regions.Rect(
                regions.Interval.from([
                    Math.floor(baseRegion.rows.length / this.numRowSections * row),
                    Math.floor(baseRegion.rows.length / this.numRowSections * (row + 1)) - 1
                ]),
                regions.Interval.from([
                    Math.floor(baseRegion.columns.length / this.numColumnSections * column),
                    Math.floor(baseRegion.columns.length / this.numColumnSections * (column + 1)) - 1
                ])
            );
            const subRect = baseRegion.subRegion(relativeSubRect, true);
            subRegions.push(subRect);
        });

        return subRegions;
    }
}

/**
 *
 */
regions.IterationOrder = class IterationOrder {
    /**
     * @param {regions.Layout} layout
     */
    constructor(layout) {
        this.layout = layout;
    }

    /**
     * @param {regions.IterationOrderLike} order
     * @returns {regions.IterationOrder}
     */
    static from(order) {
        if (order instanceof Function) {
            return order(regions.IterationOrder.default());;
        }
        if (order instanceof regions.Layout) {
            return new regions.IterationOrder(order);
        }
        if (order instanceof regions.IterationOrder) {
            return order;
        }
        throw new Error("Argument is not assignable to IterationOrderLike");
    }

    /**
     * @returns {regions.IterationOrder}
     */
    static default() {
        return new regions.IterationOrder(new regions.Layout.Default());
    }

    /**
     * @returns {regions.IterationOrder}
     */
    columns() {
        return new regions.IterationOrder(new regions.Layout.Composite([
            this.layout,
            new regions.Layout.Columns()
        ]));
    }

    /**
     * @returns {regions.IterationOrder}
     */
    static columns() {
        return regions.IterationOrder.default().columns();
    }

    /**
     * @returns {regions.IterationOrder}
     */
    rows() {
        return new regions.IterationOrder(new regions.Layout.Composite([
            this.layout,
            new regions.Layout.Rows()
        ]));
    }

    /**
     * @returns {regions.IterationOrder}
     */
    static rows() {
        return regions.IterationOrder.default().rows();
    }

    /**
     *
     * @param {number} rows
     * @param {number} columns
     * @param {regions.IterationOrderLike} order
     * @returns {regions.IterationOrder}
     */
    sections(rows, columns, order) {
        return new regions.IterationOrder(new regions.Layout.Composite([
            this.layout,
            new regions.Layout.Sections(rows, columns, regions.IterationOrder.from(order))
        ]));
    }

    static sections(rows, columns, order) {
        return regions.IterationOrder.default().sections(rows, columns, order);
    }

    /**
     * @param {regions.Rect} baseRegion
     * @param {regionForEachCallback} fn
     * @returns {regions.IterationOrder}
     */
    forEachCell(baseRegion, fn) {
        this.layout.transform(baseRegion).forEach(region => {
            region.forEachCell(fn);
        });
        return this;
    }

    /**
     * @template [T=unknown]
     * @param {regions.Rect} baseRegion
     * @param {regionMapCallback<T>} fn
     * @returns {T[]}
     */
    map(baseRegion, fn) {
        return this.layout.transform(baseRegion).flatMap(region => {
            return region.map(fn);
        });
    }

    /**
     * @template [T=unknown]
     * @param {regions.Rect} baseRegion
     * @param {regionFlatMapCallback<T>} fn
     * @returns {T[]}
     */
    flatMap(baseRegion, fn) {
        return this.layout.transform(baseRegion).flatMap(region => {
            return region.flatMap(fn);
        });
    }
};

regions.IterationOrderWithBaseRegion = class IterationOrderWithBaseRegion {
    /**
     * @param {regions.Rect} baseRegion
     * @param {regions.IterationOrderLike} order
     */
    constructor(baseRegion, order) {
        this.baseRegion = baseRegion;
        this.order = order ? regions.IterationOrder.from(order) : regions.IterationOrder.default();
    }

    /**
     * @returns {regions.IterationOrderWithBaseRegion}
     */
    columns() {
        return new regions.IterationOrderWithBaseRegion(this.baseRegion, this.order.columns());
    }

    /**
     * @returns {regions.IterationOrderWithBaseRegion}
     */
    rows() {
        return new regions.IterationOrderWithBaseRegion(this.baseRegion, this.order.rows());
    }

    /**
     * @param {number} rows
     * @param {number} columns
     * @param {regions.IterationOrder | regions.Layout | iterationOrderFactory} order
     * @returns {regions.IterationOrderWithBaseRegion}
     */
    sections(rows, columns, order) {
        return new regions.IterationOrderWithBaseRegion(this.baseRegion, this.order.sections(rows, columns, order));
    }

    /**
     * @param {regionForEachCallback} fn
     * @returns {regions.IterationOrderWithBaseRegion}
     */
    forEachCell(fn) {
        this.order.forEachCell(this.baseRegion, fn);
        return this;
    }

    /**
     * @template [T=unknown]
     * @param {regionMapCallback<T>} fn
     * @returns {T[]}
     */
    map(fn) {
        return this.order.map(this.baseRegion, fn);
    }

    /**
     * @template [T=unknown]
     * @param {regionFlatMapCallback<T>} fn
     * @returns {T[]}
     */
    flatMap(fn) {
        return this.order.flatMap(this.baseRegion, fn);
    }
}

/**
 * @callback iterationOrderFactory
 * @param {regions.IterationOrder} order
 * @returns {regions.IterationOrder}
 */

/**
 * @typedef {regions.IterationOrder | regions.Layout | iterationOrderFactory} regions.IterationOrderLike
 */

/**
 * @typedef {regions.Interval | [number, number]} regions.IntervalLike
 */


/**
 * Callback for iterating over a region.
 *
 * @callback regionForEachCallback
 * @param {number} row
 * @param {number} column
 * @returns {void}
 */

/**
 * Callback for iterating over a region.
 *
 * @template [T=unknown]
 * @callback regionMapCallback
 * @param {number} row
 * @param {number} column
 * @returns {T}
 */

/**
 * Callback for iterating over a region.
 *
 * @template [T=unknown]
 * @callback regionFlatMapCallback
 * @param {number} row
 * @param {number} column
 * @returns {T[]}
 */
