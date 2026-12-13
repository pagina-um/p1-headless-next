import Link from "next/link";
import { euros } from "../archive";
import styles from "./ContractSummary.module.css";

type Props = {
  name: string;
  href: string;
  amount: number | null;
  count?: number;
  rank?: number;
  detail?: string;
};

export function ContractSummary({ name, href, amount, count, rank, detail }: Props) {
  return (
    <div className={styles.entry}>
      <div className={styles.line}>
        <div className={styles.identity}>
          {rank != null && <span className={styles.rank}>{rank}.</span>}
          <div>
            <Link href={href} prefetch={false}>{name}</Link>
            {count != null && (
              <span className={styles.count}>
                {count} {count === 1 ? "contrato" : "contratos"}
              </span>
            )}
          </div>
        </div>
        <strong className={styles.amount}><span>{euros(amount)}</span></strong>
      </div>
      {detail && <p className="mt-2 text-sm text-stone-600">{detail}</p>}
    </div>
  );
}
