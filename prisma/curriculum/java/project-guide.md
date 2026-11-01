## Extract a calculation into a method

The workshop checker grows more testable when main demonstrates behavior and separate methods calculate results. A method declaration names an operation, specifies parameter types and declares the type it returns. Parameters receive the caller's argument values. return sends the computed result back; printing is a separate presentation operation.

For this beginner program, static lets main call the helper without creating an object. The long return type below promises an integer result in the long range. Casting an operand before multiplication prevents an int product from overflowing before assignment. This helper still needs callers to enforce valid business inputs: choosing a wide type does not make a negative ticket count acceptable.

~~~java
public class Main {
    static long totalCents(int priceCents, int count) {
        return (long) priceCents * count;
    }

    public static void main(String[] args) {
        long observed = totalCents(125, 3);
        System.out.println(observed);
        if (observed != 375L) {
            throw new IllegalStateException("Receipt calculation failed");
        }
    }
}
~~~

Compile Main.java with javac and run java Main. The output is 375. The explicit check throws an exception if the observed result differs from the expectation, so it works even when Java assertions are disabled. An exception interrupts ordinary execution and reports the error; it is useful here as test evidence, not as the application's routine rejection message.

## Build the remaining behavior yourself

Implement the eligibility method from the optional exercise. Its boolean result must combine a null-safe role comparison, a positive count and an inclusive capacity bound. Keep the test inputs in main for this project; interactive Scanner input is outside this module's requirements.

For each test, record role, count, seats and the expected boolean before running the program. Include a newly allocated String with student content, null, a different role, zero and both sides of the capacity boundary. Display a useful reason for rejected bookings and call the price helper only after eligibility succeeds.

## Submission evidence

Your repository must include Main.java, setup/run instructions and a README test table with observed values. Explain why changing the destination variable to long would not fix an earlier int multiplication. The scaffold supplies the calculation example; eligibility, rejection messages, demonstrations and documented reasoning remain your work.
