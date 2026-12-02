package ua.sportpayok.kabinet;

import android.app.job.JobParameters;
import android.app.job.JobService;
import android.os.Handler;
import android.os.Looper;

public class OrderCheckService extends JobService {
    private final Object lock = new Object();
    private Work current;

    @Override
    public boolean onStartJob(JobParameters params) {
        Work work = new Work(params);
        synchronized (lock) {
            if (current != null) {
                current.stopped = true;
                current.thread.interrupt();
            }
            current = work;
            work.thread = new Thread(() -> runCheck(work), "order-alert-check");
            work.thread.start();
        }
        return true;
    }

    @Override
    public boolean onStopJob(JobParameters params) {
        synchronized (lock) {
            if (current != null && current.params.getJobId() == params.getJobId()) {
                current.stopped = true;
                current.thread.interrupt();
                current = null;
            }
        }
        return OrderAlerts.isEnabled(this);
    }

    private void runCheck(Work work) {
        boolean retry;
        try {
            retry = !OrderAlerts.check(this);
        } catch (Exception e) {
            retry = true;
        }
        final boolean needsRetry = retry;
        new Handler(Looper.getMainLooper()).post(() -> {
            synchronized (lock) {
                if (!work.stopped && current == work) {
                    current = null;
                    jobFinished(work.params, needsRetry);
                }
            }
        });
    }

    private static final class Work {
        final JobParameters params;
        Thread thread;
        boolean stopped;

        Work(JobParameters params) {
            this.params = params;
        }
    }
}
