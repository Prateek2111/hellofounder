import { InfiniteSlider } from "@/components/ui/infinite-slider";
import { cn } from "@/lib/utils";

const indianStartups = [
  { name: "Razorpay", sector: "Fintech" },
  { name: "Zerodha", sector: "Fintech" },
  { name: "Physics Wallah", sector: "Edtech" },
  { name: "Lenskart", sector: "Consumer" },
  { name: "Cashfree Payments", sector: "Fintech" },
  { name: "CRED", sector: "Fintech" },
  { name: "Groww", sector: "Wealth" },
  { name: "Swiggy", sector: "Consumer" },
];

interface LogoCloudProps extends React.ComponentProps<"section"> {}

export function LogoCloud({ className, ...props }: LogoCloudProps) {
  return (
    <section
      className={cn(
        "pt-[340px] pb-32 max-lg:pt-[340px] max-lg:pb-20 max-md:pt-24 max-md:pb-16 bg-background",
        className
      )}
      {...props}
    >
      <div className="max-w-[1040px] mx-auto px-4 max-lg:max-w-full">
        <p className="text-center text-muted-foreground font-medium mb-12 max-md:mb-8 text-base font-sans">
          Curated Indian Startups in Our Pool
        </p>

        <div className="relative">
          <div className="absolute left-0 top-0 bottom-0 w-24 max-md:w-12 bg-gradient-to-r from-background to-transparent z-10 pointer-events-none" />
          <div className="absolute right-0 top-0 bottom-0 w-24 max-md:w-12 bg-gradient-to-l from-background to-transparent z-10 pointer-events-none" />

          <InfiniteSlider gap={56} speed={25}>
            {indianStartups.map((startup) => (
              <div
                key={startup.name}
                className="flex items-center gap-2 shrink-0 select-none text-muted-foreground/75 hover:text-foreground transition-colors"
              >
                <span className="text-xl md:text-2xl font-bold font-display tracking-tight whitespace-nowrap">
                  {startup.name}
                </span>
              </div>
            ))}
          </InfiniteSlider>
        </div>
      </div>
    </section>
  );
}

export default LogoCloud;
