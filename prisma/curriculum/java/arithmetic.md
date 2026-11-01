## Concept: operand types affect arithmetic

An expression's result depends on its operands. Dividing two ints performs integer division and truncates toward zero. Assigning that result to double happens afterward and cannot restore the fraction. Convert an operand before division when a fractional result is intended. A cast requests a conversion; it does not guarantee preservation of every value.

Java's int has a fixed range. Ordinary integer overflow wraps rather than raising an exception. Use a wider type when its documented range is sufficient, or checked operations such as Math.multiplyExact when overflow must be reported. Widening only the destination does not change an earlier int multiplication: widen an operand first. This matters for totals and indexes, not just interview puzzles.

## Worked example

Compare an integer quotient assigned to double with a floating-point quotient. Include a negative case to distinguish Java's truncation from Python's floor division.

~~~java
public class Main {
    public static void main(String[] args) {
        int total = 7;
        int groups = 2;
        double truncated = total / groups;
        double fractional = (double) total / groups;
        System.out.println(truncated);
        System.out.println(fractional);
        System.out.println(-7 / 3);
        long area = 50_000L * 50_000;
        System.out.println(area);
    }
}
~~~

The outputs are 3.0, 3.5, -2 and 2500000000. The L suffix makes an operand long, so multiplication uses long arithmetic. Without promotion, assigning an overflowed int result to long would preserve the wrong result.

## Common mistakes

Integer division by zero raises ArithmeticException. Floating-point division can produce infinity or NaN, so checking only for exceptions is insufficient. The + operator also concatenates strings: "total: " + 2 + 3 produces total: 23. Parentheses around 2 + 3 make the intended total: 5 explicit.

## Practice

Predict "double value = 5 / 2" and repair it in two ways. Explain why "long area = 50000 * 50000" is unsafe. Test zero, an ordinary value and a near-limit value when implementing a total-price calculation. State the range your implementation promises to handle.

## Takeaways

Reason about operand types before result assignment. A wider destination cannot recover lost information. Casting, overflow checking and input validation solve different problems.
