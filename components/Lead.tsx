type Props = {
  as?: "h1" | "h2" | "h3";
  id?: string;
  title: string;
  className?: string;
  children?: React.ReactNode;
};

/** A heading that runs on into its text, as in a newspaper. The end of `title` needs its own punctuation. */
export function Lead({ as: Heading = "h2", id, title, className = "", children }: Props) {
  return (
    <div className={`lead ${className}`}>
      <Heading id={id}>{title}</Heading> {children && <p>{children}</p>}
    </div>
  );
}
