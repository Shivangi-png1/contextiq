import './globals.css';

export const metadata = {
  title: 'ContextIQ — AI Product Quality Dashboard',
  description: 'LLM eval and context engineering experiments for AI product teams',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}