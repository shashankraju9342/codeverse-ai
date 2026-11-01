## Concept: source, compilation and execution

Java source describes instructions using declared types. A compiler checks source and produces bytecode; a Java Virtual Machine executes that bytecode. The JDK includes development tools such as javac. A runtime alone is not sufficient for the compile command used here. Check "java --version" and "javac --version", then create a folder containing Main.java. Compile with "javac Main.java" and run with "java Main". Do not add .class to the run command.

For consistency this course uses an explicit class and the conventional public static void main entry point, including on JDKs supporting shorter entry forms. A class groups declarations. The main method is where execution begins. String[] args contains command-line arguments; later modules explain arrays and methods in detail.

Java distinguishes primitive values such as int, double and boolean from reference types such as String. An int is a signed 32-bit integer. A declaration specifies a variable's type; assignment supplies or changes its value. The type constrains representation, not business meaning: a negative seat count is still an int.

## Worked example

Create a file with a name matching its public class. Trace the subtotal before compiling.

~~~java
public class Main {
    public static void main(String[] args) {
        int priceCents = 125;
        int quantity = 3;
        int totalCents = priceCents * quantity;
        quantity = 4;
        System.out.println(totalCents);
        System.out.println(priceCents * quantity);
    }
}
~~~

The output is 375 followed by 500. Assignment stores a result, not a live formula. After changing quantity, the previously computed total stays unchanged. Semicolons end statements and braces delimit blocks; indentation makes that structure readable.

## Common mistakes

Main and main differ because identifiers are case-sensitive. A public class named Main belongs in Main.java. A local variable must be assigned before use. Assigning 3.5 directly to int is a compiler error, not automatic rounding. These examples use integer cents; later work introduces BigDecimal and explicit rounding policies.

## Practice

Change the price to 250 and predict both output lines. Remove a semicolon intentionally, compile, locate the first diagnostic and restore it. Explain the difference between a compiler error and a wrong subtotal in a program that compiles.

## Takeaways

Separate source, bytecode and runtime. Types restrict representation, while domain rules need validation. Trace tables reveal stale calculations even when the compiler accepts a program.
