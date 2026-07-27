declare namespace variance {
    type Resolve<T> = T extends Function ? T : { [K in keyof T]: T[K] };

    /**
     * Multi-variant union whose resolved type depends on the context.
     *
     * `variance.Out<variance.Union<T1 | T2>>` becomes `T1 | T2`.
     * `variance.In<variance.Union<T1 | T2>>` becomes `T1 & T2`.
     */
    class Union<T> {
        constructor(value: T);
        value: T;
    }

    /**
     * `variance.Out<variance.Union<T1 | T2>>` becomes `T1 | T2`.
     */
    type Out<T> = T extends Union<infer Inner> ? Unwrap<Inner> : T;

    /**
     * `variance.In<variance.Union<T1 | T2>>` becomes `T1 & T2`.
     */
    type In<T> = T extends Union<infer Inner> ? Unwrap<UnionToIntersection<Inner>> : T;

    /**
     * This type takes a union of types and returns an intersection of those types.
     *
     * For example, given the union type `A | B | C`, it will return the intersection type `A & B & C`.
     */
    type UnionToIntersection<Union> = (Union extends any ? (_: Union) => void : never) extends ((_: infer Component) => void) ? Component : never;

    /**
     * Prevent {@link UnionToIntersection} from taking apart this type.
     */
    class Wrap<T> {
        constructor(value: T);
        value: T;
    }

    /**
     * Remove an outer {@link Wrap} type layer.
     */
    type Unwrap<T> = T extends Wrap<infer Inner> ? Inner : T;
}
