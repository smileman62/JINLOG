export default function BlogLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <div className="relative z-10">{children}</div>;
}
