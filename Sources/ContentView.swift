import SwiftUI

struct ContentView: View {
    @State private var count = 0

    var body: some View {
        VStack(spacing: 20) {
            Text("Hvrizxn")
                .font(.largeTitle)
                .bold()
            Text("Нажатий: \(count)")
                .font(.title2)
            Button("Нажми меня") {
                count += 1
            }
            .buttonStyle(.borderedProminent)
        }
        .padding()
    }
}