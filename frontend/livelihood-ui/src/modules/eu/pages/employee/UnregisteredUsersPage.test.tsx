import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useAuthStore } from "@/shared";
import { useRecordingUrl, useUnregisteredRequests } from "../../hooks/use-unregistered-requests";
import { UnregisteredUsersPage } from "./UnregisteredUsersPage";

vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => vi.fn(),
  Link: ({ to, children, ...rest }: { to: string; children: React.ReactNode }) => (
    <a href={to} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("../../hooks/use-unregistered-requests", () => ({
  useUnregisteredRequests: vi.fn(),
  useRecordingUrl: vi.fn(),
}));

const caller = {
  id: "r1",
  callId: "c1",
  phoneNumber: "7338689003",
  enteredPhoneNumber: "9876543210",
  knowsSelco: true,
  language: "en",
  pincode: "686602",
  state: "Kerala",
  district: "Kottayam",
  recordingFileStoreId: "fs-1",
  transcriptOriginal: "My inverter is not working.",
  transcriptEnglish: "My inverter is not working.",
  query: "My inverter is not working.",
  receivedAt: new Date(2026, 10, 27, 12, 16).getTime(),
};

function renderPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <UnregisteredUsersPage />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  useAuthStore.setState({ accessToken: "token-1", user: { uuid: "u1", roles: [{ code: "END_USER_ADMIN" }] } });
  vi.mocked(useUnregisteredRequests).mockReturnValue({
    data: { callers: [caller], total: 1 },
    isLoading: false,
    isError: false,
    error: null,
  } as never);
  vi.mocked(useRecordingUrl).mockReturnValue({
    data: "https://files/rec.wav",
    isLoading: false,
    isError: false,
  } as never);
});

afterEach(() => {
  useAuthStore.setState({ accessToken: null, user: null });
});

describe("UnregisteredUsersPage", () => {
  it("lists each caller with their number, location and query", () => {
    renderPage();

    const row = screen.getByRole("row", { name: /7338689003/ });
    expect(within(row).getByText("27 Nov 2026, 12:16")).toBeInTheDocument();
    expect(within(row).getByText("Entered 9876543210")).toBeInTheDocument();
    expect(within(row).getByText("Kerala")).toBeInTheDocument();
    expect(within(row).getByText("Kottayam")).toBeInTheDocument();
    expect(within(row).getByText("English")).toBeInTheDocument();
    expect(within(row).getByText("My inverter is not working.")).toBeInTheDocument();
  });

  it("does not show a status column or filter", () => {
    renderPage();

    expect(screen.queryByRole("columnheader", { name: "Status" })).not.toBeInTheDocument();
    expect(screen.queryByRole("combobox", { name: "Status" })).not.toBeInTheDocument();
  });

  it("shows why the IVR could not process a call", async () => {
    vi.mocked(useUnregisteredRequests).mockReturnValue({
      data: {
        callers: [{ ...caller, transcriptOriginal: undefined, transcriptEnglish: undefined, query: undefined,
          failureReason: "Transcription failed: empty recording" }],
        total: 1,
      },
      isLoading: false,
      isError: false,
      error: null,
    } as never);
    const user = userEvent.setup();
    renderPage();

    await user.click(screen.getByRole("row", { name: /7338689003/ }));

    expect(screen.getByText("Transcription failed: empty recording")).toBeInTheDocument();
    expect(screen.getByText("No transcript available")).toBeInTheDocument();
  });

  it("opens the caller's details with the recording and transcript when a row is clicked", async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(screen.getByRole("row", { name: /7338689003/ }));

    const dialog = screen.getByRole("dialog", { name: "Caller Details" });
    expect(within(dialog).getByText("686602")).toBeInTheDocument();
    expect(within(dialog).getByText("Yes")).toBeInTheDocument();
    expect(within(dialog).getByLabelText("Recording")).toHaveAttribute("src", "https://files/rec.wav");
    expect(within(dialog).getByRole("link", { name: "Download" })).toHaveAttribute("href", "https://files/rec.wav");
    expect(within(dialog).getByText("My inverter is not working.")).toBeInTheDocument();
    expect(within(dialog).queryByText("Transcript (English)")).not.toBeInTheDocument();
    expect(useRecordingUrl).toHaveBeenCalledWith("fs-1");
  });

  it("shows the English transcript separately when it differs from the original", async () => {
    vi.mocked(useUnregisteredRequests).mockReturnValue({
      data: {
        callers: [{ ...caller, transcriptOriginal: "ನನ್ನ ಇನ್ವರ್ಟರ್ ಕೆಲಸ ಮಾಡುತ್ತಿಲ್ಲ", language: "kn" }],
        total: 1,
      },
      isLoading: false,
      isError: false,
      error: null,
    } as never);
    const user = userEvent.setup();
    renderPage();

    await user.click(screen.getByRole("row", { name: /7338689003/ }));

    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText("ನನ್ನ ಇನ್ವರ್ಟರ್ ಕೆಲಸ ಮಾಡುತ್ತಿಲ್ಲ")).toBeInTheDocument();
    expect(within(dialog).getByText("Transcript (English)")).toBeInTheDocument();
  });

  it("says so when there is no recording", async () => {
    vi.mocked(useUnregisteredRequests).mockReturnValue({
      data: { callers: [{ ...caller, recordingFileStoreId: undefined }], total: 1 },
      isLoading: false,
      isError: false,
      error: null,
    } as never);
    const user = userEvent.setup();
    renderPage();

    await user.click(screen.getByRole("row", { name: /7338689003/ }));

    expect(screen.getByText("No recording available")).toBeInTheDocument();
  });

  it("shows an empty state when there are no calls", () => {
    vi.mocked(useUnregisteredRequests).mockReturnValue({
      data: { callers: [], total: 0 },
      isLoading: false,
      isError: false,
      error: null,
    } as never);

    renderPage();

    expect(screen.getByText("No calls from unregistered numbers found")).toBeInTheDocument();
  });

  it("renders nothing for a user without end user admin access", () => {
    useAuthStore.setState({ user: { uuid: "u2", roles: [{ code: "COMPLAINANT" }] } });

    const { container } = renderPage();

    expect(container).toBeEmptyDOMElement();
  });
});
