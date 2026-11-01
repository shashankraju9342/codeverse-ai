## Concept: compare values and explain decisions

Java's boolean type has values true and false. An if condition must be boolean; integers cannot stand in for truth. Comparisons produce booleans. The operators && and || short-circuit, evaluating the second operand only when needed. Write both parts of a rule explicitly: quantity > 0 && quantity <= capacity.

String is a reference type. The == operator compares references, while equals compares string content. Interning can make incorrect == comparisons appear to work for some literals. Tests using only literals can conceal the error. When text content matters, use equals; placing a known constant on the left also handles a possibly null input safely.

A debugger pauses execution at breakpoints so you can inspect state. First identify a reproducible input and expected result. Compiler diagnostics, runtime exceptions and logical errors require different investigations. Read the first relevant diagnostic instead of changing unrelated code until messages disappear.

## Worked example

A booking needs an available positive quantity and a recognized category. A newly allocated string prevents accidental reliance on interning.

~~~java
public class Main {
    public static void main(String[] args) {
        int quantity = 3;
        int capacity = 4;
        String category = new String("student");
        boolean validQuantity = quantity > 0 && quantity <= capacity;
        boolean discount = "student".equals(category);
        if (validQuantity && discount) {
            System.out.println("Student booking accepted");
        }
        System.out.println("student" == category);
    }
}
~~~

The outputs are Student booking accepted and false. Content comparison succeeds even though the references differ. Creating a new String is useful for demonstrating this distinction, but unnecessary in ordinary application code.

## Common mistakes

"quantity > 0 || quantity <= capacity" admits invalid values because only one condition must succeed. A single & evaluates both boolean operands, unlike short-circuit &&. Assignment to a boolean inside a condition can be legal but unintended. Java assertions are normally disabled unless enabled explicitly; do not rely on them as production input validation.

## Practice

Create a truth table for quantities -1, 0, 1, 4 and 5. Fix the || bug and verify the boundaries. Compare a null category safely; explain why category.equals("student") would throw. Record one failing input and its regression test in your project README.

## Takeaways

Use content comparison for strings and explicit boolean conditions for decisions. A useful debugging fix explains the cause and prevents recurrence rather than merely producing the desired output once.
